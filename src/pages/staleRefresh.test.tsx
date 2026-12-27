import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StudyRooms } from '../components/StudyRooms';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import BoardsPage from './BoardsPage';
import CirclePage from './CirclePage';
import CirclesPage from './CirclesPage';
import EventPage from './EventPage';
import EventsPage from './EventsPage';
import FeedPage from './FeedPage';
import TeamupPage from './TeamupPage';
import TeamupsPage from './TeamupsPage';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: null, refreshProfile: vi.fn() }) }));

const show = (ui: React.ReactElement, at = '/x/i1') => render(
  <MotionProvider><MemoryRouter initialEntries={[at]}><ToastProvider><Routes><Route path="*" element={ui} /><Route path="/x/:id" element={ui} /></Routes></ToastProvider></MemoryRouter></MotionProvider>,
);
const down = () => new ApiError('unknown');
/** What the app does when the tab comes back to the front: refresh in the background. */
async function refresh(spy: { mock: { calls: unknown[] } }) {
  const before = spy.mock.calls.length;
  act(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await waitFor(() => expect(spy.mock.calls.length).toBeGreaterThan(before));
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}
afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); });

const later = '2030-01-10T10:00:00Z';
const event = (id: string, title: string) => ({ id, title, description: '', category: 'tech', phase: 'upcoming', starts_at: later, ends_at: null, venue: '', capacity: 0, going_count: 1, interested_count: 0, my_rsvp: null, is_mine: false, host_id: 'h', host_name: 'Ravi', host_avatar: null, friends_going: 0, friend_names: [], created_at: later }) as never;
const circle = (id: string, name: string) => ({ id, name, description: '', topic: 'social', member_count: 2, is_member: false, is_full: false, my_role: null, owner_name: 'Ravi', meet_at: null, meet_note: null, created_at: later }) as never;
const teamup = (id: string, title: string) => ({ id, title, details: '', kind: 'project', subject: '', slots: 2, accepted_count: 0, pending_count: 0, status: 'open', expires_at: later, is_mine: false, my_response: null, author_id: 'a', author_name: 'Ravi', author_avatar: null, author_branch: 'CSE', author_year: 2, created_at: later }) as never;
const board = (id: string, title: string) => ({ id, title, body: '', kind: 'lost', is_mine: false, closed: false, status: 'open', author_id: 'a', author_name: 'Ravi', author_avatar: null, created_at: later, expires_at: later }) as never;
const story = { id: 'f1', kind: 'story', body: 'Rain today', hearts: 0, hearted: false, is_mine: false, author_id: 'a', author_name: 'Ravi', author_avatar: null, created_at: later, expires_at: later, status: 'active' } as never;
const room = { id: 'r1', name: 'Maths', subject: '', focus_min: 25, break_min: 5, started_at: new Date().toISOString(), member_count: 1, is_member: false, is_host: false, host_id: 'h', host_name: 'Ravi', host_avatar: null } as never;

describe('a failed background refresh keeps what is already on screen', () => {
  it('event page, including an open report dialog', async () => {
    const get = vi.spyOn(api.events, 'get').mockResolvedValue(event('i1', 'Hack night'));
    vi.spyOn(api.events, 'clubsOf').mockResolvedValue({});
    show(<EventPage />);
    fireEvent.click(await screen.findByRole('button', { name: /more options.*Hack night|Hack night/i }));
    fireEvent.click(await screen.findByText(/report/i));
    const box = () => screen.getByRole('textbox') as HTMLTextAreaElement;
    fireEvent.change(box(), { target: { value: 'spam link' } });
    get.mockRejectedValue(down());
    await refresh(get);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(box().value).toBe('spam link');
  });

  it('circle page, also for the member list', async () => {
    const c = { ...(circle('i1', 'Chess') as object), is_member: true, my_role: 'member' } as never;
    const get = vi.spyOn(api.circles, 'get').mockResolvedValue(c);
    const members = vi.spyOn(api.circles, 'members').mockResolvedValue([{ user_id: 'u', full_name: 'Meena', role: 'member', branch: 'CSE', year: 2, avatar_url: null }] as never);
    vi.spyOn(api.clubs, 'official').mockResolvedValue([]);
    vi.spyOn(api.clubs, 'events').mockResolvedValue([]);
    vi.spyOn(api.moderation, 'amIAdmin').mockResolvedValue(false);
    vi.spyOn(api.groupChat, 'list').mockResolvedValue([]);
    vi.spyOn(api.groupChat, 'unread').mockResolvedValue([]);
    vi.spyOn(api.groupChat, 'markRead').mockResolvedValue(undefined as never);
    show(<CirclePage />);
    await screen.findByText('Meena');
    members.mockRejectedValue(down());
    await refresh(members);
    expect(screen.getByText('Meena')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    get.mockRejectedValue(down());
    await refresh(get);
    expect(screen.getByRole('heading', { name: 'Chess' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('team-up page, also for the answers', async () => {
    const mine = { ...(teamup('i1', 'Robotics') as object), is_mine: true } as never;
    const get = vi.spyOn(api.teamups, 'get').mockResolvedValue(mine);
    const responses = vi.spyOn(api.teamups, 'responses').mockResolvedValue([{ user_id: 'u', full_name: 'Meena', status: 'pending', note: '', branch: 'CSE', year: 2, avatar_url: null }] as never);
    vi.spyOn(api.teamups, 'team').mockResolvedValue([]);
    vi.spyOn(api.groupChat, 'list').mockResolvedValue([]);
    vi.spyOn(api.groupChat, 'unread').mockResolvedValue([]);
    vi.spyOn(api.groupChat, 'markRead').mockResolvedValue(undefined as never);
    show(<TeamupPage />);
    await screen.findByText('Meena');
    responses.mockRejectedValue(down());
    await refresh(responses);
    expect(screen.getByText('Meena')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    get.mockRejectedValue(down());
    await refresh(get);
    expect(screen.getByRole('heading', { name: 'Robotics' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('events list', async () => {
    const list = vi.spyOn(api.events, 'list').mockResolvedValue([event('e1', 'Hack night')]);
    show(<EventsPage />);
    await screen.findByText('Hack night');
    list.mockRejectedValue(down());
    await refresh(list);
    expect(screen.getByText('Hack night')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('circles list', async () => {
    vi.spyOn(api.clubs, 'official').mockResolvedValue([]);
    const list = vi.spyOn(api.circles, 'list').mockResolvedValue([circle('c1', 'Chess')]);
    show(<CirclesPage />);
    await screen.findByText('Chess');
    list.mockRejectedValue(down());
    await refresh(list);
    expect(screen.getByText('Chess')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('team-ups list', async () => {
    const list = vi.spyOn(api.teamups, 'list').mockResolvedValue([teamup('t1', 'Robotics')]);
    show(<TeamupsPage />);
    await screen.findByText('Robotics');
    list.mockRejectedValue(down());
    await refresh(list);
    expect(screen.getByText('Robotics')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('boards list', async () => {
    vi.spyOn(api.boards, 'mentorMatches').mockResolvedValue([]);
    vi.spyOn(api.boards, 'votes').mockResolvedValue({});
    vi.spyOn(api.boards, 'photos').mockResolvedValue({});
    const list = vi.spyOn(api.boards, 'list').mockResolvedValue([board('b1', 'Blue bottle')]);
    show(<BoardsPage />);
    await screen.findByText('Blue bottle');
    list.mockRejectedValue(down());
    await refresh(list);
    expect(screen.getByText('Blue bottle')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('feed', async () => {
    vi.spyOn(api.feed, 'enabled').mockResolvedValue(true);
    const list = vi.spyOn(api.feed, 'list').mockResolvedValue([story]);
    show(<FeedPage />);
    await screen.findByText('Rain today');
    list.mockRejectedValue(down());
    await refresh(list);
    expect(screen.getByText('Rain today')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('study rooms', async () => {
    const rooms = vi.spyOn(api.study, 'rooms').mockResolvedValue([room]);
    show(<StudyRooms />);
    await screen.findByText('Maths');
    rooms.mockRejectedValue(down());
    await refresh(rooms);
    expect(screen.getByText('Maths')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('results of other filters are not passed off as current', () => {
  it('a failed search shows the error, not the earlier list, also while it is retried', async () => {
    const list = vi.spyOn(api.events, 'list').mockResolvedValue([event('e1', 'Hack night')]);
    show(<EventsPage />);
    await screen.findByText('Hack night');
    list.mockRejectedValue(down());
    fireEvent.click(screen.getByText('My RSVPs'));
    await screen.findByRole('alert');
    expect(screen.queryByText('Hack night')).toBeNull();
    list.mockReturnValue(new Promise(() => {}));
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(screen.queryByText('Hack night')).toBeNull();
  });

  it('a failed "Show more" keeps the loaded rows and offers a retry', async () => {
    const page = Array.from({ length: 20 }, (_, i) => event(`e${i}`, `Night ${i}`));
    const list = vi.spyOn(api.events, 'list').mockResolvedValue(page);
    show(<EventsPage />);
    await screen.findByText('Night 0');
    list.mockRejectedValue(down());
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
    await screen.findByRole('alert');
    expect(screen.getByText('Night 0')).toBeInTheDocument();
    list.mockResolvedValue([...page, event('e20', 'Night 20')]);
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    await screen.findByText('Night 20');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
