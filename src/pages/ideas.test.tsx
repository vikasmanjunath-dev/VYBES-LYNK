import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { MotionProvider } from '../lib/motion';
import { BoardCard } from '../components/BoardCard';
import InboxPage from './InboxPage';
import PersonPage from './PersonPage';
import SearchPage from './SearchPage';
import FindPage from './FindPage';
import TeamupsPage from './TeamupsPage';
import { EventEditor } from '../components/EventEditor';
import { TeamupEditor } from '../components/TeamupEditor';
import { BoardEditor } from '../components/BoardEditor';
import { ShareLink } from '../components/ShareLink';
import { byEndingSoon } from '../lib/teamups';

const me = { id: 'me', interests: ['Chess', 'music'], vibes: [] };
const them = { id: 'p1', full_name: 'Diya Rao', branch: 'CSE', course: 'BE', year: 2, age: null, bio: '', interests: ['chess', 'art'], vibes: [], avatar_url: null };
const social = { incoming: [] as unknown[], people: {} as Record<string, unknown>, unread: {}, respond: vi.fn(), reload: vi.fn(), loading: false, error: null, relation: () => ({ kind: 'none' }) };
vi.mock('../context/SocialContext', () => ({ useSocial: () => social }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: me }) }));
vi.mock('../hooks/useGroupUnread', () => ({ useGroupUnread: () => ({ groups: [], reload: vi.fn(), loading: false, error: null }) }));
vi.mock('../components/layout/Page', () => ({ Page: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('../components/RelationActions', () => ({ RelationActions: () => null }));

function Where() { const l = useLocation(); return <output data-testid="where">{l.pathname + l.search}</output>; }
const show = (ui: React.ReactNode, at = '/', path = '*') => render(<MotionProvider><MemoryRouter initialEntries={[at]}><ToastProvider><Routes><Route path={path} element={ui} /></Routes><Where /></ToastProvider></MemoryRouter></MotionProvider>);
afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); social.incoming = []; social.people = {}; });

const post = { id: 'b1', kind: 'lost', title: 'Blue bottle', details: 'see https://x.in/a', place: '', subject: '', when_at: null, status: 'open', expires_at: '2027-01-30T00:00:00Z', created_at: '2026-12-20T00:00:00Z', author_id: 'p1', author_name: 'Diya', author_avatar: null, author_branch: 'CSE', author_year: 2, is_mine: false } as const;

describe('I-02 links in posts', () => {
  it('links a board post address', () => {
    show(<BoardCard post={post} />);
    expect(screen.getByRole('link', { name: 'https://x.in/a' }).getAttribute('rel')).toBe('noopener noreferrer');
  });
});

describe('I-03 search boards', () => {
  it('lists board posts even when another source fails', async () => {
    vi.spyOn(api.profiles, 'search').mockRejectedValue(new Error('x'));
    for (const a of [api.circles, api.events, api.teamups]) vi.spyOn(a, 'list').mockResolvedValue([]);
    vi.spyOn(api.boards, 'list').mockResolvedValue([post]);
    show(<SearchPage />, '/search?q=bottle');
    const group = await screen.findByRole('region', { name: 'Boards' });
    expect(within(group).getByRole('link').getAttribute('href')).toBe('/boards?q=Blue%20bottle');
  });
});

describe('I-04 inbox requests', () => {
  it('shows branch and year and links the name to the profile', async () => {
    vi.spyOn(api.events, 'list').mockResolvedValue([]);
    vi.spyOn(api.verification, 'mine').mockResolvedValue({ verification: 'verified' } as never);
    social.incoming = [{ id: 'c1', requester_id: 'p1' }]; social.people = { p1: them };
    show(<InboxPage />);
    expect((await screen.findByRole('link', { name: 'Diya Rao' })).getAttribute('href')).toBe('/u/p1');
    expect(screen.getByText('CSE · Year 2')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Accept' })).toBeTruthy();
  });
});

const person = () => {
  vi.spyOn(api.profiles, 'get').mockResolvedValue(them as never);
  vi.spyOn(api.profiles, 'mutuals').mockResolvedValue({ total: 0, people: [] });
  vi.spyOn(api.vibeResult, 'of').mockResolvedValue(null);
  show(<PersonPage />, '/u/p1', '/u/:id');
};

describe('I-05 in common', () => {
  it('names shared interests whatever the case', async () => {
    person();
    expect((await screen.findByTestId('common')).textContent).toBe('You both: chess');
  });
});

describe('I-06 safety help', () => {
  it('opens the safety page from the person menu', async () => {
    person();
    fireEvent.click(await screen.findByRole('button', { name: /more/i }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Safety help' }));
    expect(screen.getByTestId('where').textContent).toBe('/safety');
  });
});

describe('I-08 interest to find', () => {
  it('links each interest and Find applies it as the only filter', async () => {
    person();
    expect((await screen.findByRole('link', { name: '#art' })).getAttribute('href')).toBe('/find?interest=art');
  });
  it('searches by that interest only', async () => {
    const search = vi.spyOn(api.profiles, 'search').mockResolvedValue([]);
    sessionStorage.setItem('vl-ss:find:filters', JSON.stringify({ query: 'zz' }));
    show(<FindPage />, '/find?interest=art');
    await vi.waitFor(() => expect(search.mock.calls.at(-1)![0]).toMatchObject({ query: '', interests: ['art'] }));
  });
});

describe('I-17 I-18 find toggles', () => {
  it('hides connections and sorts by what is shared', async () => {
    vi.spyOn(api.profiles, 'search').mockResolvedValue([{ ...them, id: 'a', full_name: 'Ann', interests: [] }, { ...them, id: 'b', full_name: 'Bo' }, { ...them, id: 'c', full_name: 'Cy' }] as never);
    social.relation = ((id: string) => ({ kind: id === 'c' ? 'connected' : 'none', connection: { id: 'x', updated_at: '' } })) as never;
    show(<FindPage />);
    fireEvent.click(screen.getByRole('button', { name: /Filters/ }));
    await screen.findAllByTestId('person-card');
    fireEvent.click(screen.getByRole('button', { name: 'Hide people I am connected with' }));
    fireEvent.click(screen.getByRole('button', { name: 'Most in common' }));
    expect(screen.getAllByTestId('person-card').map((c) => c.getAttribute('aria-label'))).toEqual(['Bo', 'Ann']);
    social.relation = () => ({ kind: 'none' });
  });
});

const teamup = (id: string, accepted: number, expires: string) => ({ id, title: id, kind: 'study', details: 'details here', subject: '', slots: 2, accepted_count: accepted, status: 'open', expires_at: expires, created_at: expires, author_id: 'p1', author_name: 'D', author_avatar: null, author_branch: 'CSE', author_year: 2, is_mine: false, my_response: null, pending_count: null });

describe('I-09 I-10 team-up chips', () => {
  it('orders by end time with unreadable ones last', () =>
    expect(byEndingSoon([{ expires_at: '' }, { expires_at: '2027-02-01' }, { expires_at: '2027-01-01' }]).map((p) => p.expires_at)).toEqual(['2027-01-01', '2027-02-01', '']));
  it('hides full posts and Clear filters resets', async () => {
    vi.spyOn(api.teamups, 'list').mockResolvedValue([teamup('full', 2, '2027-01-02'), teamup('free', 0, '2027-01-03')] as never);
    show(<TeamupsPage />);
    await screen.findByText('full');
    fireEvent.click(screen.getByRole('button', { name: 'Has a place' }));
    expect(screen.queryByText('full')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('full')).toBeTruthy();
  });
});

const field = (re: RegExp) => (screen.getByLabelText(re) as HTMLInputElement).value;

describe('I-11 I-12 I-13 post again', () => {
  it('prefills an event without date or time', () => {
    show(<EventEditor open onClose={vi.fn()} copy={{ title: 'Fest', venue: 'Hall', description: 'Fun', capacity: 30, category: 'tech', starts_at: '2026-01-01T10:00:00Z', ends_at: null, going_count: 4 } as never} />);
    expect([field(/title/i), field(/venue|where/i), field(/^starts/i)]).toEqual(['Fest', 'Hall', '']);
  });
  it('prefills a team-up', () => {
    show(<TeamupEditor open onClose={vi.fn()} copy={teamup('Robo team', 0, '2026-01-01') as never} />);
    expect(screen.getByDisplayValue('Robo team')).toBeTruthy();
    expect(screen.getByDisplayValue('details here')).toBeTruthy();
  });
  it('prefills a board post and offers it only when expired', () => {
    const again = vi.fn();
    show(<BoardCard post={{ ...post, is_mine: true, status: 'expired' }} onAgain={again} />);
    fireEvent.click(screen.getByRole('button', { name: 'Post again' }));
    expect(again).toHaveBeenCalled();
    show(<BoardEditor open onClose={vi.fn()} onCreate={vi.fn()} copy={post} />);
    expect(screen.getByDisplayValue('Blue bottle')).toBeTruthy();
  });
});

describe('I-15 I-16 share', () => {
  it('each board post has a share link', () => {
    show(<BoardCard post={post} />);
    expect(screen.getByRole('button', { name: 'Share link' })).toBeTruthy();
  });
  it('shows a QR for the same address, only on request', async () => {
    show(<ShareLink title="Fest" url="https://c.in/events/1" qr />);
    expect(screen.queryByTestId('qr')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show QR' }));
    expect((await screen.findByTestId('qr')).getAttribute('aria-label')).toBe('https://c.in/events/1');
  });
});
