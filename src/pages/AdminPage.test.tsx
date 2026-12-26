import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RevealAuthor } from '../components/FeedAdmin';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import AdminPage from './AdminPage';

const show = (ui = <AdminPage />) => render(<MotionProvider><MemoryRouter><ToastProvider>{ui}</ToastProvider></MemoryRouter></MotionProvider>);
const base = { created_at: new Date().toISOString(), status: 'open' as const, action: null, admin_note: null, reporter_name: 'Meena', reason: 'rude', distinct_reporters: 1 };
const person = { ...base, id: 'r1', reporter_id: 'a', reported_id: 'b', reported_name: 'Ravi', reported_avatar: null, category: 'other' as const, reported_state: 'active' as const, reported_report_count: 1 };
const circle = (id: string, name: string) => ({ ...base, id, circle_id: id, circle_name: name, reporter_id: 'a', owner_id: 'b', owner_name: 'Ravi', member_count: 2, circle_status: 'active' as const });
/** A request that stays open until the test fails it. */
function held() {
  let fail!: () => void;
  const promise = new Promise<never>((_, reject) => { fail = () => reject(new ApiError('rate_limited')); });
  return { promise, fail };
}
const press = (name: string | RegExp, scope: Pick<typeof screen, 'getByRole'> = screen) => fireEvent.click(scope.getByRole('button', { name }));
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const tryToClose = () => {
  fireEvent.keyDown(document, { key: 'Escape' });
  press('Close', within(screen.getByRole('dialog')));
  press('Cancel', within(screen.getByRole('dialog')));
};
async function failsAndKeeps(fail: () => void, label: RegExp, typed: string) {
  tryToClose();
  fail();
  await screen.findByText(/too (many|fast)|slow down|try again/i);
  expect((screen.getByLabelText(label) as HTMLInputElement).value).toBe(typed);
}
async function openCircles() {
  vi.spyOn(api.moderation, 'reports').mockResolvedValue([]);
  vi.spyOn(api.moderation, 'circleReports').mockResolvedValue([circle('c1', 'Chess'), circle('c2', 'Film')]);
  show();
  fireEvent.click(screen.getByText('Circles'));
  await screen.findByRole('button', { name: 'Hide circle Chess' });
}

afterEach(() => vi.restoreAllMocks());

describe('moderator dialogs keep the typed note when the action fails', () => {
  it('person report: cannot be closed mid-request, and keeps the note after the failure', async () => {
    vi.spyOn(api.moderation, 'reports').mockResolvedValue([person]);
    vi.spyOn(api.moderation, 'reportPhotos').mockResolvedValue([]);
    const h = held();
    vi.spyOn(api.moderation, 'act').mockReturnValue(h.promise);
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Warn Ravi' }));
    type(/message shown/i, 'Please stop');
    press('Warn');
    await failsAndKeeps(h.fail, /message shown/i, 'Please stop');
  });

  it('content report: cannot be closed mid-request, and keeps the note after the failure', async () => {
    const h = held();
    vi.spyOn(api.moderation, 'actCircle').mockReturnValue(h.promise);
    await openCircles();
    press('Hide circle Chess');
    type(/internal note/i, 'Seen twice');
    press('Hide circle');
    await failsAndKeeps(h.fail, /internal note/i, 'Seen twice');
  });

  it('content report: a note typed for one report is not carried to another', async () => {
    await openCircles();
    press('Hide circle Chess');
    type(/internal note/i, 'About chess only');
    press('Cancel');
    press('Hide circle Film');
    expect((screen.getByLabelText(/internal note/i) as HTMLInputElement).value).toBe('');
  });

  it('confession look-up: cannot be closed mid-request, and keeps the reason after the failure', async () => {
    const h = held();
    vi.spyOn(api.feed, 'adminReveal').mockReturnValue(h.promise);
    show(<RevealAuthor postId="p1" />);
    press('Who wrote it');
    type(/why do you need/i, 'A real safety problem');
    press('Look up and log');
    await failsAndKeeps(h.fail, /why do you need/i, 'A real safety problem');
  });
});
