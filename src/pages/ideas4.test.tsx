import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { TestAlert } from '../components/TrustSections';
import { PersonCard } from '../components/PersonCard';
import { api } from '../lib/api';
import { arrangeConnections, loadStars, toggleStar } from '../lib/connectionList';
import { saveQuiet } from '../lib/trust';
import { MotionProvider } from '../lib/motion';
import InboxPage from './InboxPage';
import SearchPage from './SearchPage';

const social = { incoming: [], people: {}, unread: { p1: 2 }, respond: vi.fn(), reload: vi.fn(), loading: false, error: null };
const gu = { groups: [{ scope: 'circle', scope_id: 'c1', name: 'Chess', unread: 1 }], reload: vi.fn(), loading: false, error: null };
vi.mock('../context/SocialContext', () => ({ useSocial: () => social }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: null }) }));
vi.mock('../hooks/useGroupUnread', () => ({ useGroupUnread: () => gu }));
vi.mock('../components/layout/Page', () => ({ Page: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear(); });
const show = (ui: React.ReactNode) => render(<MotionProvider><MemoryRouter><ToastProvider>{ui}</ToastProvider></MemoryRouter></MotionProvider>);

describe('I-31 stars', () => {
  it('keeps unread first, then starred, per account', () => {
    expect([...toggleStar('me', 'c')]).toEqual(['c']);
    expect(loadStars('other').size).toBe(0);
    expect(arrangeConnections(['a', 'b', 'c'], (x) => x, (x) => x, { b: 1 }, '', loadStars('me'))).toEqual(['b', 'c', 'a']);
    expect(toggleStar('me', 'c').size).toBe(0);
  });
});

describe('I-32 mark all read', () => {
  it('marks both kinds and offers retry after a failure', async () => {
    vi.spyOn(api.events, 'list').mockResolvedValue([]);
    vi.spyOn(api.verification, 'mine').mockResolvedValue({ verification: 'verified' } as never);
    const dm = vi.spyOn(api.chat, 'markRead').mockRejectedValueOnce(new Error('x')).mockResolvedValue();
    const group = vi.spyOn(api.groupChat, 'markRead').mockResolvedValue();
    show(<InboxPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    fireEvent.click(await screen.findByRole('button', { name: /try again|retry/i }));
    await waitFor(() => expect(dm).toHaveBeenCalledTimes(2));
    expect(group).toHaveBeenCalledWith('circle', 'c1');
  });
});

describe('I-33 recent searches', () => {
  it('shows mine and clears them', () => {
    localStorage.setItem('vl-recent:search:me', JSON.stringify(['chess']));
    show(<SearchPage />);
    expect(screen.getByRole('button', { name: 'chess' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByRole('button', { name: 'chess' })).toBeNull();
    expect(localStorage.getItem('vl-recent:search:me')).toBeNull();
  });
});

describe('I-35 preview', () => {
  it('has no actions and no private fields', () => {
    show(<PersonCard preview person={{ id: 'me', full_name: 'Me', branch: 'CSE', course: 'BE', year: 2, age: null, bio: 'hi', interests: [], vibes: [], avatar_url: null, usn: '1AB' } as never} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText(/1AB/)).toBeNull();
  });
});

describe('I-36 test alert', () => {
  const stub = (permission: string) => { const made = vi.fn(); vi.stubGlobal('Notification', Object.assign(function (t: string) { made(t); }, { permission, requestPermission: async () => permission })); return made; };
  const press = () => { show(<TestAlert />); fireEvent.click(screen.getByRole('button', { name: 'Send a test alert' })); };
  it('sends when allowed', async () => { const made = stub('granted'); press(); await waitFor(() => expect(made).toHaveBeenCalled()); });
  it('explains a block', async () => { stub('denied'); press(); expect(await screen.findByText(/blocked/i)).toBeTruthy(); });
  it('explains quiet hours', async () => {
    saveQuiet('me', { on: true, start: '00:00', end: '23:59' }); const made = stub('granted'); press();
    expect(await screen.findByText(/quiet hours/i)).toBeTruthy(); expect(made).not.toHaveBeenCalled();
  });
});
