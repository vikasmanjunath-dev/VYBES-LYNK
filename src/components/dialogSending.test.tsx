import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { MotionProvider } from '../lib/motion';
import BoardsPage from '../pages/BoardsPage';
import EventPage from '../pages/EventPage';
import FeedPage from '../pages/FeedPage';
import TeamupPage from '../pages/TeamupPage';
import { CircleEditor } from './CircleEditor';
import { EventEditor } from './EventEditor';
import { SavedSearches } from './SavedSearches';
import { TeamupEditor } from './TeamupEditor';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: { id: 'me', full_name: 'Asha', branch: 'CSE', year: 2, interests: [] } }) }));
vi.mock('../components/layout/Page', () => ({ Page: ({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) => <div>{action}{children}</div> }));
const show = (ui: React.ReactElement, path = '/x/:id') => render(<MotionProvider><MemoryRouter initialEntries={['/x/1']}><ToastProvider><Routes><Route path={path} element={ui} /></Routes></ToastProvider></MemoryRouter></MotionProvider>);
const never = () => new Promise<never>(() => undefined);
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear(); });

/** While the request is in flight neither Escape nor a button may close the dialog and drop the text. */
async function staysOpen(field: HTMLElement, send: HTMLElement, typed: string) {
  fireEvent.change(field, { target: { value: typed } });
  fireEvent.click(send);
  fireEvent.keyDown(document, { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: /close/i }));
  const cancel = screen.queryByRole('button', { name: /^cancel$/i });
  if (cancel) fireEvent.click(cancel);
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect((field as HTMLInputElement).value).toBe(typed);
}

describe('a dialog that is sending cannot be closed', () => {
  it('new circle', async () => {
    const onClose = vi.fn();
    show(<CircleEditor open onClose={onClose} onCreate={never} />);
    await staysOpen(screen.getByLabelText(/^Name/), screen.getByRole('button', { name: 'Create circle' }), 'Chess nights');
    expect(onClose).not.toHaveBeenCalled();
  });
  it.each(['event', 'teamup'] as const)('edit %s', async (which) => {
    const onClose = vi.fn();
    const at = new Date(Date.now() + 86_400_000).toISOString();
    show(which === 'event'
      ? <EventEditor open onClose={onClose} onSave={never} event={{ id: '1', title: 'Meet up', description: '', category: 'tech', venue: 'Hall', starts_at: at, ends_at: null, capacity: null } as never} />
      : <TeamupEditor open onClose={onClose} onSave={never} post={{ id: '1', kind: 'study', title: 'Study', subject: '', details: '', slots: 2 } as never} />);
    await staysOpen(screen.getByLabelText(/details/i), screen.getByRole('button', { name: /save/i }), 'Bring notes');
    expect(onClose).not.toHaveBeenCalled();
  });
  it('save search', async () => {
    vi.spyOn(api.savedFilters, 'list').mockResolvedValue([]);
    vi.spyOn(api.savedFilters, 'save').mockImplementation(never);
    show(<SavedSearches active={1} filters={{ interests: [] } as never} onApply={() => undefined} />);
    fireEvent.click(await screen.findByRole('button', { name: /save/i }));
    await staysOpen(screen.getByRole('textbox'), screen.getByRole('dialog').querySelector<HTMLElement>('button[type=submit]')!, 'My people');
  });
  it.each(['boards', 'feed', 'event', 'teamup report', 'teamup join'] as const)('%s', async (which) => {
    const soon = new Date(Date.now() + 86_400_000).toISOString();
    const base = { id: '1', title: 'T', description: '', details: '', created_at: soon, is_mine: false, status: 'open', author_id: 'h', author_name: 'R', host_id: 'h', host_name: 'R', friend_count: 0, friend_names: [], friends_going: 0, friend_names_going: [] };
    if (which === 'boards') {
      vi.spyOn(api.boards, 'list').mockResolvedValue([{ ...base, kind: 'lost', author_name: 'R', expires_at: soon } as never]);
      vi.spyOn(api.boards, 'report').mockImplementation(never);
      show(<BoardsPage />);
    } else if (which === 'feed') {
      vi.spyOn(api.feed, 'list').mockResolvedValue([{ id: '1', kind: 'story', body: 'hello', mine: false, mood: 'ocean', created_at: soon, expires_at: soon, options: null, status: 'active' } as never]);
      vi.spyOn(api.feed, 'report').mockImplementation(never);
      show(<FeedPage />);
    } else if (which === 'event') {
      vi.spyOn(api.events, 'get').mockResolvedValue({ ...base, category: 'tech', venue: 'Hall', starts_at: soon, ends_at: null, capacity: null, going_count: 0, host_name: 'R', host_id: 'h', phase: 'upcoming', my_status: null } as never);
      vi.spyOn(api.events, 'report').mockImplementation(never);
      show(<EventPage />);
    } else {
      vi.spyOn(api.teamups, 'get').mockResolvedValue({ ...base, kind: 'study', subject: '', slots: 2, expires_at: soon, author_name: 'R', author_id: 'h', my_response: null, accepted_count: 0 } as never);
      vi.spyOn(api.teamups, 'report').mockImplementation(never);
      vi.spyOn(api.teamups, 'respond').mockImplementation(never);
      show(<TeamupPage />);
    }
    const join = which === 'teamup join';
    if (join) fireEvent.click((await screen.findAllByRole('button', { name: /i'm in/i }))[0]!);
    else {
      fireEvent.click((await screen.findAllByRole('button', { name: /more|actions|options/i }))[0]!);
      fireEvent.click(await screen.findByRole('menuitem', { name: /report/i }));
    }
    await waitFor(() => screen.getByRole('dialog'));
    const send = screen.getAllByRole('button', { name: /send/i }).pop()!;
    await staysOpen(screen.getByRole('textbox'), send, 'not okay at all');
  });
});

it('fields are locked while the post is being sent, so nothing typed then can be lost', () => {
  show(<CircleEditor open onClose={() => undefined} onCreate={() => new Promise<void>(() => undefined)} />);
  const name = screen.getByLabelText(/^Name/);
  fireEvent.change(name, { target: { value: 'Chess nights' } });
  expect(name).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Create circle' }));
  expect(name).toBeDisabled();
});
