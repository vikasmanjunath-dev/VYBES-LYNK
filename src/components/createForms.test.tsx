import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import { BoardEditor } from './BoardEditor';
import { CircleEditor } from './CircleEditor';
import { ClubAnnouncements } from './ClubAnnouncements';
import { EventEditor } from './EventEditor';
import { FeedComposer } from './FeedComposer';
import { SavedSearches } from './SavedSearches';
import { StudyRooms } from './StudyRooms';
import { TeamupEditor } from './TeamupEditor';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: { id: 'me', full_name: 'Asha', branch: 'CSE', year: 2, interests: [] } }) }));
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear(); });

type Send = () => Promise<never>;
const show = (ui: React.ReactElement) => render(<MotionProvider><MemoryRouter><ToastProvider>{ui}</ToastProvider></MemoryRouter></MotionProvider>);
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const noop = () => undefined;

/** Each form, filled in; returns the box that holds the text and the button that sends it. */
const FORMS: Record<string, (send: Send) => Promise<[HTMLElement, HTMLElement]>> = {
  circle: async (send) => {
    show(<CircleEditor open onClose={noop} onCreate={send} />);
    const box = screen.getByLabelText(/^Name/); type(box, 'Chess nights');
    return [box, button('Create circle')];
  },
  event: async (send) => {
    show(<EventEditor open onClose={noop} onCreate={send} />);
    const box = screen.getByLabelText(/^Title/); type(box, 'Chess nights');
    const soon = new Date(Date.now() + 2 * 86_400_000);
    type(screen.getByLabelText(/^Starts/), `${soon.toISOString().slice(0, 10)}T18:00`);
    return [box, button('Post event')];
  },
  teamup: async (send) => {
    show(<TeamupEditor open onClose={noop} onCreate={send} />);
    const box = screen.getByLabelText(/^Title/); type(box, 'Chess nights');
    return [box, button('Post')];
  },
  board: async (send) => {
    show(<BoardEditor open onClose={noop} onCreate={send} />);
    const box = screen.getByLabelText(/^Title/); type(box, 'Chess nights');
    return [box, button('Post')];
  },
  story: async (send) => {
    vi.spyOn(api.feed, 'post').mockImplementation(send);
    show(<FeedComposer kind="story" onClose={noop} onPosted={noop} />);
    const box = screen.getByRole('textbox'); type(box, 'Chess nights');
    return [box, button('Post')];
  },
  'study room': async (send) => {
    vi.spyOn(api.study, 'rooms').mockResolvedValue([]);
    vi.spyOn(api.study, 'create').mockImplementation(send);
    show(<StudyRooms />);
    fireEvent.click((await screen.findAllByRole('button', { name: /start/i }))[0]!);
    const box = screen.getByLabelText(/name/i); type(box, 'Chess nights');
    return [box, button(/open room/i)];
  },
  'saved search': async (send) => {
    vi.spyOn(api.savedFilters, 'list').mockResolvedValue([]);
    vi.spyOn(api.savedFilters, 'save').mockImplementation(send);
    show(<SavedSearches active={1} filters={{ interests: [] } as never} onApply={noop} />);
    fireEvent.click(await screen.findByRole('button', { name: /save/i }));
    const box = screen.getByRole('textbox'); type(box, 'Chess nights');
    return [box, screen.getByRole('dialog').querySelector<HTMLElement>('button[type=submit]')!];
  },
  announcement: async (send) => {
    vi.spyOn(api.clubs, 'announcements').mockResolvedValue([]);
    vi.spyOn(api.clubs, 'announce').mockImplementation(send);
    show(<ClubAnnouncements circleId="c1" canPost />);
    const box = await screen.findByRole('textbox'); type(box, 'Chess nights');
    return [box, button('Post')];
  },
};

describe.each(Object.keys(FORMS))('create form: %s', (name) => {
  it('a double tap sends once', async () => {
    const send = vi.fn(() => new Promise<never>(noop));
    const [, go] = await FORMS[name]!(send);
    expect(go).toBeEnabled();
    fireEvent.click(go); fireEvent.click(go);
    await act(async () => {});
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('keeps the text when the send fails offline', async () => {
    const send = vi.fn(async (): Promise<never> => { throw new ApiError('network'); });
    const [box, go] = await FORMS[name]!(send);
    fireEvent.click(go);
    await waitFor(() => expect(go).toBeEnabled());
    expect(send).toHaveBeenCalledTimes(1);
    expect((box as HTMLInputElement).value).toBe('Chess nights');
  });
});
