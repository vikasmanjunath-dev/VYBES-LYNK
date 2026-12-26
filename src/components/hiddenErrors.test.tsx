import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SocialProvider, useSocial } from '../context/SocialContext';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import { GroupChat } from './GroupChat';
import { ShareCard } from './ShareCard';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: { id: 'me', full_name: 'Asha', branch: 'CSE', year: 2, interests: [] } }) }));
const show = (ui: React.ReactElement) => render(<MotionProvider><MemoryRouter><ToastProvider>{ui}</ToastProvider></MemoryRouter></MotionProvider>);
const down = () => new ApiError('unknown');
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

describe('a failed load is not shown as an answer', () => {
  it('share card says the verified mark or vibe may be missing, and retries', async () => {
    vi.spyOn(api.vibeResult, 'mine').mockResolvedValue(null);
    vi.spyOn(api.verification, 'mine').mockRejectedValueOnce(down()).mockResolvedValue({ verification: 'none' } as never);
    show(<ShareCard />);
    await screen.findByText(/could not be loaded/);
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(screen.queryByText(/could not be loaded/)).toBeNull());
  });
  it('group chat does not claim notifications are on when the setting is unknown', async () => {
    vi.spyOn(api.groupChat, 'list').mockResolvedValue([]);
    vi.spyOn(api.groupChat, 'markRead').mockResolvedValue(undefined);
    vi.spyOn(api.groupChat, 'subscribe').mockReturnValue(() => {});
    const unread = vi.spyOn(api.groupChat, 'unread').mockRejectedValue(down());
    show(<GroupChat scope="circle" id="c1" />);
    await screen.findByText(/no messages yet/i);   // the load, unread included, has settled
    expect(unread).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /mute/i })).toBeDisabled();
  });
  it('unread counts that never loaded are reported, not counted as zero', async () => {
    vi.spyOn(api.connections, 'list').mockResolvedValue([]);
    vi.spyOn(api.chat, 'unreadCounts').mockRejectedValue(down());
    function Probe() { const s = useSocial(); return <p>{s.loading ? 'loading' : s.error ?? 'no error'}</p>; }
    show(<SocialProvider><Probe /></SocialProvider>);
    await waitFor(() => expect(screen.queryByText('loading')).toBeNull());
    expect(screen.queryByText('no error')).toBeNull();
  });
});
