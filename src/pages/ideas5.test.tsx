import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { MotionProvider } from '../lib/motion';
import ActivityPage from './ActivityPage';
import AdminPage from './AdminPage';
import BoardsPage from './BoardsPage';
import CalendarPage from './CalendarPage';
import FeedPage from './FeedPage';
import InboxPage from './InboxPage';
import JoinPage from './JoinPage';

const download = vi.fn();
const social = { incoming: [], people: { p1: { full_name: 'Diya', avatar_url: 'data:image/png;base64,AA==' } }, unread: { p1: 1 }, respond: vi.fn(), reload: vi.fn(), loading: false, error: null };
vi.mock('../context/SocialContext', () => ({ useSocial: () => social }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: null }) }));
vi.mock('../hooks/useGroupUnread', () => ({ useGroupUnread: () => ({ groups: [], reload: vi.fn(), loading: false, error: null }) }));
vi.mock('../hooks/useDownload', () => ({ useDownload: () => download }));
vi.mock('../hooks/useFeedEnabled', () => ({ useFeedEnabled: () => true }));
vi.mock('../lib/native', async (o) => ({ ...(await o<object>()), isNative: true }));
vi.mock('../components/layout/Page', () => ({ Page: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('../components/GroupsSwitch', () => ({ GroupsSwitch: () => null }));
vi.mock('../components/MentorMatches', () => ({ MentorMatches: () => null }));
vi.mock('../hooks/useActivity', () => ({ useActivity: () => ({ items: [{ id: 'a', kind: 'message', person_id: 'p1', name: 'D', at: new Date().toISOString() }] }) }));
afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); localStorage.clear(); });
const show = (ui: React.ReactNode) => render(<MotionProvider><MemoryRouter><ToastProvider>{ui}</ToastProvider></MemoryRouter></MotionProvider>);

const feed = (id: string, is_mine: boolean) => ({ id, kind: 'story', body: id, is_mine, author_id: 'x', author_name: 'X', author_avatar: null, created_at: new Date().toISOString(), expires_at: '2027-02-01T00:00:00Z', status: 'visible', hearts: 0, hearted: false, options: [], my_vote: null, image_path: null });
const post = (id: string, expires_at: string) => ({ id, kind: 'lost', title: id, details: '', place: '', subject: '', when_at: null, status: 'open', expires_at, created_at: expires_at, author_id: 'x', author_name: 'X', author_avatar: null, author_branch: 'CSE', author_year: 2, is_mine: false });

describe('I-37 my posts', () => {
  it('filters to mine with an empty state', async () => {
    vi.spyOn(api.feed, 'list').mockResolvedValue([feed('theirs', false)] as never);
    show(<FeedPage />);
    await screen.findByTestId('feed-list');
    fireEvent.click(screen.getByRole('button', { name: 'My posts' }));
    expect(screen.queryByTestId('feed-list')).toBeNull();
    expect(screen.getByText('None of your posts are in this tab')).toBeTruthy();
  });
});

describe('I-38 I-39 boards', () => {
  it('sorts by expiry and filters photos for lost and found', async () => {
    vi.spyOn(api.boards, 'list').mockResolvedValue([post('later', '2027-03-01T00:00:00Z'), post('sooner', '2027-02-01T00:00:00Z')] as never);
    vi.spyOn(api.boards, 'photos').mockResolvedValue({ later: 'p' });
    vi.spyOn(api.boards, 'votes').mockResolvedValue({});
    vi.spyOn(api.boards, 'photoUrl').mockResolvedValue('data:,x');
    show(<BoardsPage />);
    const titles = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    await screen.findByTestId('board-list');
    fireEvent.click(screen.getByRole('button', { name: 'Ending soon' }));
    expect(titles()).toEqual(['sooner', 'later']);
    expect(screen.queryByRole('button', { name: 'Has a photo' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /lost/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Has a photo' }));
    await waitFor(() => expect(titles()).toEqual(['later']));
  });
});

const report = (id: string, category: string, reason: string) => ({ id, category, reason, reported_name: `N${id}`, reported_id: id, reporter_name: 'R', created_at: new Date().toISOString(), reported_report_count: 1, distinct_reporters: 1, reported_state: 'active', status: 'open', action: null, admin_note: null, reported_avatar: null });

describe('I-43 to I-46 moderation', () => {
  it('counts tabs, searches, filters by category and fills a standard text', async () => {
    vi.spyOn(api.moderation, 'reports').mockResolvedValue([report('1', 'spam', 'sells things'), report('2', 'stalking', 'follows me')] as never);
    for (const f of ['circleReports', 'teamupReports', 'eventReports', 'boardReports'] as const) vi.spyOn(api.moderation, f).mockResolvedValue([]);
    vi.spyOn(api.feed, 'adminReports').mockResolvedValue([]);
    vi.spyOn(api.moderation, 'reportPhotos').mockResolvedValue([]);
    const act = vi.spyOn(api.moderation, 'act');
    show(<AdminPage />);
    expect(await screen.findByRole('radio', { name: /^People \(2\)$/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Events' })).toBeTruthy();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'follows' } });
    expect(screen.getByTestId('shown-count').textContent).toBe('Showing 1 of 2');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'spam' }));
    expect(screen.getByTestId('shown-count').textContent).toBe('Showing 1 of 2');
    fireEvent.click(screen.getByRole('button', { name: /warn N1/i }));
    const box = screen.getByRole('combobox') as HTMLSelectElement;
    fireEvent.change(box, { target: { value: box.options[1]!.value } });
    expect(screen.getByDisplayValue(/respectful/)).toBeTruthy();
    expect(act).not.toHaveBeenCalled();
  });
});

describe('I-47 I-48 I-49 I-50', () => {
  it('shows the unread sender photo', async () => {
    vi.spyOn(api.events, 'list').mockResolvedValue([]);
    vi.spyOn(api.verification, 'mine').mockResolvedValue({ verification: 'verified' } as never);
    const { container } = show(<InboxPage />);
    expect(container.querySelector('a[href="/chat/p1"] img')).toBeTruthy();
  });
  it('offers Share on the phone app', () => {
    show(<JoinPage />);
    expect(screen.getByRole('button', { name: 'Share link' })).toBeTruthy();
  });
  it('remembers the activity filter', () => {
    const first = show(<ActivityPage />);
    fireEvent.click(screen.getByRole('radio', { name: /messages/i }));
    first.unmount();
    show(<ActivityPage />);
    expect(screen.getByRole('radio', { name: /messages/i }).getAttribute('aria-checked')).toBe('true');
  });
  it('downloads one event, not for a waitlist place', async () => {
    const ev = (id: string, my_rsvp: string) => ({ id, title: id, my_rsvp, phase: 'upcoming', starts_at: '2027-02-01T10:00:00Z', ends_at: null, venue: '', description: '' });
    vi.spyOn(api.events, 'list').mockResolvedValue([ev('Fest', 'going'), ev('Full', 'waitlist')] as never);
    show(<CalendarPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add Fest to my phone calendar' }));
    expect(download.mock.calls[0]![0]).toBe('Fest.ics');
    expect(screen.queryByRole('button', { name: /Add Full/ })).toBeNull();
  });
});
