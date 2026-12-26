import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import { ClubAnnouncements } from './ClubAnnouncements';
import { WeeklyDigest } from './WeeklyDigest';

const social = vi.hoisted(() => ({ loading: false, connections: [], unread: {} as Record<string, number> }));
vi.mock('../context/SocialContext', () => ({ useSocial: () => social }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me' }) }));
const show = (ui: React.ReactElement) => render(<MotionProvider><MemoryRouter><ToastProvider>{ui}</ToastProvider></MemoryRouter></MotionProvider>);
const down = () => new ApiError('unknown');
const retry = () => fireEvent.click(screen.getByRole('button', { name: /try again/i }));
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); social.unread = {}; });

describe('club announcements', () => {
  it.each([false, true])('a failed load is an error with retry, not "none" (can post: %s)', async (canPost) => {
    const load = vi.spyOn(api.clubs, 'announcements').mockRejectedValueOnce(down())
      .mockResolvedValue([{ id: 'n1', body: 'Practice at five', pinned: false, author_name: 'Ravi', created_at: new Date().toISOString(), can_delete: false }]);
    show(<ClubAnnouncements circleId="c1" canPost={canPost} />);
    await screen.findByRole('alert');
    expect(screen.queryByText(/no announcements/i)).toBeNull();
    retry();
    await screen.findByText('Practice at five');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(load).toHaveBeenCalledTimes(2);
  });
});

describe('weekly digest', () => {
  it.each(['events', 'teamups'] as const)('a failed %s request shows an error with retry', async (which) => {
    vi.spyOn(api.events, 'list').mockResolvedValue([]);
    vi.spyOn(api.teamups, 'list').mockResolvedValue([]);
    vi.spyOn(api[which], 'list').mockRejectedValueOnce(down());
    social.unread = { a: 2 };
    show(<WeeklyDigest />);
    await screen.findByRole('alert');
    expect(screen.getByText(/2 unread/i)).toBeTruthy();
    retry();
    await vi.waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});
