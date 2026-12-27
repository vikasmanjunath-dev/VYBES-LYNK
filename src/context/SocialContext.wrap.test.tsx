import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { MotionProvider } from '../lib/motion';
import { SocialProvider, useSocial } from './SocialContext';
import { ToastProvider } from './ToastContext';

vi.mock('./AuthContext', () => ({ useAuth: () => ({ userId: 'me' }) }));
afterEach(() => vi.restoreAllMocks());

let social!: ReturnType<typeof useSocial>;
function Probe() { social = useSocial(); return <p>{social.loading ? 'loading' : `${social.connections.length} rows`}</p>; }
const row = { id: 'r1', requester_id: 'me', receiver_id: 'b', status: 'pending', updated_at: 'x' };

describe('after an action', () => {
  it('a load that was already running is not taken as the fresh state', async () => {
    vi.spyOn(api.connections, 'subscribe').mockReturnValue(() => {});
    vi.spyOn(api.chat, 'subscribe').mockReturnValue(() => {});
    vi.spyOn(api.chat, 'unreadCounts').mockResolvedValue({});
    vi.spyOn(api.profiles, 'getMany').mockResolvedValue([]);
    const list = vi.spyOn(api.connections, 'list').mockResolvedValue([]);
    vi.spyOn(api.connections, 'send').mockResolvedValue(undefined as never);
    render(<MotionProvider><MemoryRouter><ToastProvider><SocialProvider><Probe /></SocialProvider></ToastProvider></MemoryRouter></MotionProvider>);
    await screen.findByText('0 rows');
    let finishOld!: (r: never[]) => void;
    list.mockImplementationOnce(() => new Promise((r) => { finishOld = r; })).mockResolvedValue([row] as never);
    act(() => { void social.reload(); });
    await waitFor(() => expect(finishOld).toBeTypeOf('function'));
    let sent!: Promise<void>;
    await act(async () => { sent = social.send('b'); await new Promise((r) => setTimeout(r, 0)); });
    await act(async () => { finishOld([]); await sent; });
    expect(screen.getByText('1 rows')).toBeInTheDocument();
  });
});
