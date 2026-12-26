import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import type { Circle } from '../lib/types';
import CirclePage from './CirclePage';
import SearchPage from './SearchPage';
import { PrivacySection } from './ProfilePage';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', refreshProfile: vi.fn() }) }));
vi.mock('../context/PresenceContext', () => ({ usePresence: () => ({ ghost: false, setGhost: vi.fn() }) }));
const show = (ui: React.ReactElement) => render(<MotionProvider><MemoryRouter initialEntries={['/circles/c1']}><ToastProvider><Routes><Route path="/circles/:id" element={ui} /></Routes></ToastProvider></MemoryRouter></MotionProvider>);
const down = () => new ApiError('unknown');
const retry = () => fireEvent.click(screen.getByRole('button', { name: /try again/i }));
afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); });

const circle: Circle = { id: 'c1', name: 'Chess', description: '', topic: 'social', member_count: 2, is_member: true, is_full: false, my_role: 'member', owner_name: 'Ravi', meet_at: null, meet_note: null } as Circle;
function stubCircle() {
  vi.spyOn(api.circles, 'get').mockResolvedValue(circle);
  vi.spyOn(api.circles, 'members').mockResolvedValue([]);
  vi.spyOn(api.moderation, 'amIAdmin').mockResolvedValue(false);
  vi.spyOn(api.clubs, 'announcements').mockResolvedValue([]);
}

describe('circle page', () => {
  it('a failed official-club list is shown with retry', async () => {
    stubCircle();
    vi.spyOn(api.clubs, 'events').mockResolvedValue([]);
    vi.spyOn(api.clubs, 'official').mockRejectedValueOnce(down()).mockResolvedValue([{ id: 'c1' } as never]);
    show(<CirclePage />);
    await screen.findByRole('alert');
    retry();
    await screen.findByTestId('official-badge');
    expect(screen.queryByRole('button', { name: /try again/i })).toBeNull();
  });
  it('failed club events are shown with retry', async () => {
    stubCircle();
    vi.spyOn(api.clubs, 'official').mockResolvedValue([]);
    const events = vi.spyOn(api.clubs, 'events').mockRejectedValue(down());
    show(<CirclePage />);
    await screen.findByRole('button', { name: /try again/i });
    events.mockResolvedValue([]);
    retry();
    await waitFor(() => expect(screen.queryByRole('button', { name: /try again/i })).toBeNull());
  });
});

describe('profile phone and age', () => {
  it.each([['Phone', '+91 98765 43210'], ['Age', '27']])('a failed %s save keeps what was typed', async (label, typed) => {
    vi.spyOn(api.profiles, 'getPrivate').mockResolvedValue({ age: 20, phone: null, show_age: true, share_email: false, share_phone: false, share_usn: false, visibility: 'everyone' } as never);
    const save = vi.spyOn(api.profiles, 'updatePrivate').mockRejectedValue(down());
    show(<PrivacySection />);
    const input = () => screen.getByLabelText(new RegExp(`^${label}`)) as HTMLInputElement;
    await screen.findByLabelText(/^Phone/);
    fireEvent.change(input(), { target: { value: typed } });
    const button = screen.getAllByRole('button', { name: 'Save' }).find((b) => !(b as HTMLButtonElement).disabled)!;
    fireEvent.click(button);
    await screen.findByText(/something went wrong/i);
    expect(save).toHaveBeenCalledTimes(1);
    expect(input().value).toBe(typed);
  });
});

describe('search', () => {
  it('a failed search says so and can be retried, instead of claiming nothing matched', async () => {
    const people = vi.spyOn(api.profiles, 'search').mockRejectedValue(down());
    const circles = vi.spyOn(api.circles, 'list').mockRejectedValue(down());
    vi.spyOn(api.events, 'list').mockRejectedValue(down());
    vi.spyOn(api.teamups, 'list').mockRejectedValue(down());
    render(<MotionProvider><MemoryRouter initialEntries={['/search?q=chess']}><SearchPage /></MemoryRouter></MotionProvider>);
    await screen.findByRole('alert');
    expect(screen.queryByText(/nothing/i)).toBeNull();
    people.mockResolvedValue([]); circles.mockResolvedValue([circle]);
    retry();
    await screen.findByText('Chess');   // what did answer is shown even while another area still fails
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
