import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppealForm } from '../components/AppealForm';
import { BoardCard } from '../components/BoardCard';

import { ClubAnnouncements } from '../components/ClubAnnouncements';
import { DailyPrompt } from '../components/DailyPrompt';
import { FeedbackSection } from '../components/FeedbackSection';
import { GroupChat } from '../components/GroupChat';
import { MeetupShare } from '../components/MeetupShare';
import { PresenceProvider, usePresence } from '../context/PresenceContext';
import { ToastProvider } from '../context/ToastContext';
import ChatPage from '../pages/ChatPage';
import InboxPage from '../pages/InboxPage';
import ProfilePage from '../pages/ProfilePage';
import { api } from './api';
import { endsText } from './badgeText';
import { expiryText } from './boards';
import { noteShare, sharesToday } from './meetup';
import { MotionProvider } from './motion';
import { timeLeft } from './teamups';

const social = vi.hoisted(() => ({ incoming: [] as unknown[], people: {}, unread: {}, respond: vi.fn(), reload: vi.fn(), loading: false, error: null, connectedIds: new Set(['a', 'b']), connected: [], relation: () => ({ kind: 'connected' }) }));
vi.mock('../context/SocialContext', () => ({ useSocial: () => social }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: { id: 'me', full_name: 'Asha', branch: 'CSE', course: 'BE', year: 2, bio: '', vibes: [], interests: [] }, setProfile: vi.fn() }) }));
vi.mock('../hooks/useGroupUnread', () => ({ useGroupUnread: () => ({ groups: [], reload: vi.fn(), loading: false, error: null }) }));
vi.mock('../components/layout/Page', () => ({ Section: ({ children }: { children: React.ReactNode }) => <div>{children}</div>, Page: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

const wrap = (ui: React.ReactNode, path = '/chat/a') => <MotionProvider><MemoryRouter initialEntries={[path]}><ToastProvider><Routes><Route path="/chat/:id" element={ui} /></Routes></ToastProvider></MemoryRouter></MotionProvider>;
const show = (ui: React.ReactNode) => render(wrap(ui));
function held<T = never>() {
  let ok!: (v: T) => void, fail!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => { ok = a; fail = b; });
  return { promise, ok, fail };
}
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
const val = (el: HTMLElement) => (el as HTMLTextAreaElement).value;
const row = { id: 'm1', sender_id: 'me', receiver_id: 'a', body: 'hello', created_at: new Date().toISOString(), read_at: null } as never;
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear(); social.incoming = []; });

describe('a slow send keeps what was typed meanwhile', () => {
  function chat() {
    vi.spyOn(api.chat, 'list').mockResolvedValue([]);
    const h = held<never>();
    vi.spyOn(api.chat, 'send').mockReturnValue(h.promise);
    const view = show(<ChatPage />);
    const box = screen.getByRole('textbox', { name: 'Message' });
    type(box, 'hello');
    fireEvent.submit(box.closest('form')!);
    return { h, box, view };
  }
  it('direct chat: only the sent part is cleared', async () => {
    const { h, box } = chat();
    type(box, 'hello and one more');
    await act(async () => h.ok(row));
    expect(val(box)).toBe('and one more');
  });
  it('direct chat: leaving mid-send does not bring the sent message back as a draft', async () => {
    const { h, view } = chat();
    view.unmount();
    await act(async () => h.ok(row));
    expect(sessionStorage.length).toBe(0);
  });
  it('group chat: a failed message is kept next to the newer text', async () => {
    vi.spyOn(api.groupChat, 'list').mockResolvedValue([]);
    const h = held();
    vi.spyOn(api.groupChat, 'send').mockReturnValue(h.promise);
    show(<GroupChat scope="circle" id="c1" />);
    const box = screen.getByRole('textbox', { name: 'Message' });
    type(box, 'first');
    fireEvent.submit(box.closest('form')!);
    type(box, 'second');
    await act(async () => h.fail(new Error('offline')));
    expect(val(box)).toBe('first\nsecond');
  });
  it.each([
    ['feedback', <FeedbackSection key="f" />, () => api.feedback, 'send'],
    ['appeal', <AppealForm key="a" />, () => api.appeals, 'submit'],
    ['announcement', <ClubAnnouncements key="c" circleId="c1" canPost />, () => api.clubs, 'announce'],
  ] as const)('%s form', async (_name, ui, target, method) => {
    vi.spyOn(api.appeals, 'mine').mockResolvedValue([] as never);
    vi.spyOn(api.clubs, 'announcements').mockResolvedValue([]);
    const h = held<never>();
    vi.spyOn(target() as unknown as Record<string, () => Promise<never>>, method).mockReturnValue(h.promise);
    show(ui);
    const box = await screen.findByRole('textbox');
    type(box, 'the first version');
    const form = box.closest('form');
    if (form) fireEvent.submit(form); else fireEvent.click(screen.getByRole('button', { name: /send/i }));
    type(box, 'the first version, plus more');
    await act(async () => h.ok(undefined as never));
    expect(val(box)).toBe(', plus more');
  });
});

describe('saving the profile', () => {
  it('keeps what was typed while the save was running', async () => {
    const h = held<never>();
    vi.spyOn(api.profiles, 'update').mockReturnValue(h.promise);
    show(<PresenceProvider><ProfilePage /></PresenceProvider>);
    const bio = screen.getByRole('textbox', { name: /bio|about/i });
    type(bio, 'short bio');
    fireEvent.submit(bio.closest('form')!);
    type(bio, 'short bio and more');
    await act(async () => h.ok({ full_name: 'Asha', branch: 'CSE', course: 'BE', year: 2, bio: 'short bio', vibes: [], interests: [] } as never));
    expect(val(bio)).toBe('short bio and more');
  });
});

describe('a second tap', () => {
  it('on Accept then Decline answers the request once', () => {
    social.incoming = [{ id: 'r1', requester_id: 'a' }];
    social.respond.mockReturnValue(new Promise(() => undefined));
    vi.spyOn(api.events, 'list').mockResolvedValue([]);
    show(<InboxPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(social.respond).toHaveBeenCalledTimes(1);
  });
});

describe('leaving while a request is slow', () => {
  it('signing out before Go Live answers starts no location watch', async () => {
    const watch = vi.fn(() => 1);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { geolocation: { watchPosition: watch, clearWatch: vi.fn() } }));
    vi.spyOn(api.presence, 'getMine').mockResolvedValue({ is_live: false, ghost: false } as never);
    vi.spyOn(api.profiles, 'getPrivate').mockResolvedValue({ location_consent_at: null } as never);
    vi.spyOn(api.presence, 'recordConsent').mockResolvedValue(undefined as never);
    const h = held<null>();
    vi.spyOn(api.presence, 'setTimer').mockReturnValue(h.promise);
    const { result, unmount } = renderHook(() => usePresence(), { wrapper: PresenceProvider });
    await act(async () => undefined);
    await act(() => result.current.acceptConsent());
    const going = result.current.goLive();
    unmount();
    await act(async () => { h.ok(null); await going; });
    expect(watch).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('days end at local midnight', () => {
  const evening = new Date(2026, 11, 31, 23, 0).getTime();
  const tomorrow = new Date(2027, 0, 1, 20, 0).toISOString();
  it('something closing tomorrow is not "today"', () => {
    expect(timeLeft(tomorrow, evening)).toBe('1 day left');
    expect(endsText(tomorrow, (k) => k, evening)).toBe('cd.day1');
    expect(expiryText({ status: 'open', expires_at: tomorrow }, evening)).toBe('Expires in 1 day');
    expect(timeLeft(new Date(2026, 11, 31, 23, 30).toISOString(), evening)).toBe('Ends today');
  });
  it('a board post expiring tomorrow does not say today', () => {
    vi.useFakeTimers({ now: evening });
    show(<BoardCard post={{ id: 'p', kind: 'lost', title: 'Keys', details: '', status: 'open', expires_at: tomorrow, created_at: tomorrow, author_id: 'me', is_mine: true, author_name: 'Ravi' } as never} />);
    expect(document.body.textContent).toContain('Expires in 1 day');
  });
  it('the meet-up share limit resets at midnight', () => {
    noteShare('me', new Date(2026, 11, 31, 23, 59));
    expect(sharesToday('me', new Date(2027, 0, 1, 0, 1))).toBe(0);
    noteShare('me', new Date(2027, 0, 1, 0, 1));
    expect(sharesToday('me', new Date(2027, 0, 1, 23, 59))).toBe(1);
  });
  it('a dashboard left open over new year asks the new question', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 31, 23, 59, 30) });
    localStorage.setItem('vl-prompt-answered:me', new Date().toDateString());
    show(<DailyPrompt />);
    expect(screen.getByTestId('daily-prompt').querySelectorAll('button')).toHaveLength(0);
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    expect(screen.getByTestId('daily-prompt').querySelectorAll('button')).toHaveLength(2);
  });
  it('a dismissed share sheet is not counted as a share', async () => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: vi.fn().mockRejectedValue(Object.assign(new Error(), { name: 'AbortError' })) });
    show(<MeetupShare otherName="Ravi" onClose={() => undefined} />);
    type(screen.getByRole('textbox'), 'Main canteen');
    fireEvent.click(screen.getByRole('button', { name: 'Share note' }));
    await waitFor(() => expect(navigator.share).toHaveBeenCalled());
    await act(async () => undefined);
    expect(sharesToday('me')).toBe(0);
    delete (navigator as { share?: unknown }).share;
  });
});

describe('text typed while a private detail or a dialog is being sent is not thrown away', () => {
  it.each([['phone', /^Phone/, '9876543210', '98765432100'], ['age', /^Age/, '21', '22']] as const)('profile %s', async (_n, label, first, next) => {
    vi.spyOn(api.profiles, 'getPrivate').mockResolvedValue({ phone: '', age: 20, share_phone: false, show_age: false } as never);
    const h = held<never>();
    vi.spyOn(api.profiles, 'updatePrivate').mockReturnValue(h.promise);
    show(<PresenceProvider><ProfilePage /></PresenceProvider>);
    const box = await screen.findByLabelText(label);
    type(box, first);
    fireEvent.click(box.closest('div.flex')!.querySelector('button') ?? box.parentElement!.parentElement!.parentElement!.querySelector('button')!);
    type(box, next);
    await act(async () => h.ok(undefined as never));
    expect(val(box)).toBe(next);
  });
});
