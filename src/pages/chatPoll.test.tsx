import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GroupChat } from '../components/GroupChat';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import ChatPage from './ChatPage';

const social = vi.hoisted(() => ({ loading: false, people: {}, relation: () => ({ kind: 'connected' }), reload: async () => {} }));
vi.mock('../context/SocialContext', () => ({ useSocial: () => social }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: null }) }));

const show = (ui: React.ReactElement) => render(<MotionProvider><MemoryRouter initialEntries={['/chat/a']}><ToastProvider>{ui}</ToastProvider></MemoryRouter></MotionProvider>);
const down = () => new ApiError('unknown');
async function refresh(spy: { mock: { calls: unknown[] } }) {
  const before = spy.mock.calls.length;
  act(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await waitFor(() => expect(spy.mock.calls.length).toBeGreaterThan(before));
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}
afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); });
const msg = (id: string, body: string) => ({ id, body, sender_id: 'a', receiver_id: 'me', created_at: new Date().toISOString(), read_at: new Date().toISOString(), image_path: null });
const chat = <><Link to="/chat/b">other chat</Link><Routes><Route path="/chat/:id" element={<ChatPage />} /></Routes></>;

describe('one failed chat poll', () => {
  it('private chat keeps the conversation', async () => {
    const list = vi.spyOn(api.chat, 'list').mockResolvedValue([msg('1', 'see you at five')] as never);
    vi.spyOn(api.chat, 'reactions').mockResolvedValue([]);
    show(chat);
    await screen.findByText('see you at five');
    list.mockRejectedValue(down());
    await refresh(list);
    expect(screen.getByText('see you at five')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('private chat shows the error, not the previous conversation, when another chat fails to load', async () => {
    const list = vi.spyOn(api.chat, 'list').mockResolvedValue([msg('1', 'see you at five')] as never);
    vi.spyOn(api.chat, 'reactions').mockResolvedValue([]);
    show(chat);
    await screen.findByText('see you at five');
    list.mockRejectedValue(down());
    fireEvent.click(screen.getByText('other chat'));
    await screen.findByRole('alert');
    expect(screen.queryByText('see you at five')).toBeNull();
  });

  it('group chat keeps the conversation', async () => {
    const list = vi.spyOn(api.groupChat, 'list').mockResolvedValue([{ id: 'g1', body: 'bring the board', mine: false, deleted: false, can_delete: false, sender_id: 'a', sender_name: 'Ravi', sender_avatar: null, created_at: new Date().toISOString(), image_path: null }] as never);
    vi.spyOn(api.groupChat, 'unread').mockResolvedValue([]);
    vi.spyOn(api.groupChat, 'markRead').mockResolvedValue(undefined as never);
    show(<GroupChat scope="circle" id="c1" />);
    await screen.findByText('bring the board');
    list.mockRejectedValue(down());
    await refresh(list);
    expect(screen.getByText('bring the board')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('group chat still shows the error when nothing has loaded', async () => {
    vi.spyOn(api.groupChat, 'list').mockRejectedValue(down());
    vi.spyOn(api.groupChat, 'unread').mockResolvedValue([]);
    vi.spyOn(api.groupChat, 'markRead').mockResolvedValue(undefined as never);
    show(<GroupChat scope="circle" id="c1" />);
    await screen.findByRole('alert');
  });
});
