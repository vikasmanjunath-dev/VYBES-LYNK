import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { forgetSayHi, SayHi } from './SayHi';

const social = vi.hoisted(() => ({ connected: [] as unknown[], people: {} as Record<string, unknown>, unread: {} as Record<string, number> }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me' }) }));
vi.mock('../context/SocialContext', () => ({ useSocial: () => social }));
afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); forgetSayHi(); social.unread = {}; });

const fresh = (id: string, hours = 5) => ({ id: `c-${id}`, requester_id: 'me', receiver_id: id, status: 'accepted', created_at: '', updated_at: new Date(Date.now() - hours * 3_600_000).toISOString() });
const setup = (ids: string[], threads: Record<string, unknown[]>) => {
  social.connected = ids.map((id, i) => fresh(id, 5 + i));
  social.people = Object.fromEntries(ids.map((id) => [id, { full_name: `${id.toUpperCase()} Person` }]));
  return vi.spyOn(api.chat, 'list').mockImplementation(async (id) => (threads[id] ?? []) as never);
};
const show = () => render(<MemoryRouter><SayHi /></MemoryRouter>);

describe('SayHi', () => {
  it('suggests the newest connection nobody has written to, linking to the chat', async () => {
    setup(['a', 'b'], { a: [{ id: 1 }] });
    show();
    expect((await screen.findByTestId('say-hi')).textContent).toContain('Say hi to B');
    expect(screen.getByRole('link').getAttribute('href')).toBe('/chat/b');
  });
  it('shows a name like "$&" as typed, using its first word only', async () => {
    setup(['a'], {});
    social.people = { a: { full_name: '  A$&B   Person' } };
    show();
    expect((await screen.findByTestId('say-hi')).textContent).toContain('Say hi to A$&B');
  });
  it('asks about one chat when the newest is quiet, and never asks again about a chat that has messages', async () => {
    const list = setup(['a', 'b', 'c'], { a: [{ id: 1 }], b: [], c: [] });
    const first = show();
    expect(await screen.findByText('Say hi to B')).toBeTruthy();
    expect(list.mock.calls.map((c) => c[0])).toEqual(['a', 'b']);   // stopped at b, never asked about c
    first.unmount();
    show();
    await screen.findByText('Say hi to B');
    expect(list.mock.calls.filter((c) => c[0] === 'a')).toHaveLength(1);
  });
  it('shows nothing when every new connection already has messages', async () => {
    const list = setup(['a'], { a: [{ id: 1 }] });
    const { container } = show();
    await vi.waitFor(() => expect(list).toHaveBeenCalled());
    expect(container.textContent).toBe('');
  });
  it('does not nag when a chat cannot be read', async () => {
    const list = setup(['a'], {}).mockRejectedValue(new Error('offline'));
    const { container } = show();
    await vi.waitFor(() => expect(list).toHaveBeenCalled());
    expect(container.textContent).toBe('');
  });
  it('"Not now" hides that person for the session and moves on to the next', async () => {
    setup(['a', 'b'], {});
    show();
    await screen.findByText('Say hi to A');
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(await screen.findByText('Say hi to B')).toBeTruthy();
  });
  it('leaves at once when the other person writes first, and moves on', async () => {
    setup(['a', 'b'], {});
    const view = show();
    await screen.findByText('Say hi to A');
    social.unread = { a: 1 };
    view.rerender(<MemoryRouter><SayHi /></MemoryRouter>);
    expect(screen.queryByText('Say hi to A')).toBeNull();
    expect(await screen.findByText('Say hi to B')).toBeTruthy();
  });
  it('does not crash when the suggested person is removed or blocked while showing', async () => {
    setup(['a'], {});
    const view = show();
    await screen.findByText('Say hi to A');
    social.connected = []; social.people = {};
    view.rerender(<MemoryRouter><SayHi /></MemoryRouter>);
    expect(screen.queryByTestId('say-hi')).toBeNull();
  });
  it('"Not now" hides the card immediately, before the next chat has loaded', async () => {
    const list = setup(['a', 'b'], {});
    show();
    await screen.findByText('Say hi to A');
    list.mockImplementation(() => new Promise<never>(() => {}));
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByTestId('say-hi')).toBeNull();
  });
});
