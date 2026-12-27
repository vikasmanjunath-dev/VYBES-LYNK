import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('study: rooms with a shared timer, timetable free-time finder, no horizontal overflow on the 6-way switch', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780 });
  const a = await ctx.newPage();
  await login(a, 'ananya.kulkarni2@college.edu');
  await a.getByRole('link', { name: 'Circles' }).first().click();
  await a.getByRole('radio', { name: 'Study' }).click();
  await expect(a).toHaveURL(/\/study$/);
  const fits = await a.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(fits).toBe(true);

  // a seeded room exists; start my own
  await expect(a.getByTestId('room-card').first()).toBeVisible();
  await a.getByRole('button', { name: 'Start a room' }).first().click();
  const dlg = a.getByRole('dialog', { name: 'Start a study room' });
  await dlg.getByLabel('Room name').fill('Call 9876543210');
  await dlg.getByRole('button', { name: 'Open room' }).click();
  await expect(a.getByText('Please leave out links')).toBeVisible();
  await dlg.getByLabel('Room name').fill('Night owls');
  await dlg.getByLabel('Subject (optional)').fill('DSA');
  await dlg.getByRole('radio', { name: '50 + 10 min' }).click();
  await dlg.getByRole('button', { name: 'Open room' }).click();
  const mine = a.getByTestId('room-card').filter({ hasText: 'Night owls' });
  await expect(mine).toContainText('50+10 min');
  await expect(mine).toContainText('you host');

  // another student joins and sees the same timer phase
  const b = await ctx.newPage();
  await login(b, 'aarav.joshi1@college.edu');
  await b.goto('/study');
  const theirs = b.getByTestId('room-card').filter({ hasText: 'Night owls' });
  await theirs.getByRole('button', { name: 'Join' }).click();
  const room = b.getByRole('dialog', { name: 'Night owls' });
  await expect(room.getByTestId('room-timer')).toContainText(/Focus · round 1/);
  const awake = room.getByRole('switch', { name: 'Keep screen on' });
  await awake.click();
  await expect(awake).toHaveAttribute('aria-checked', 'true');
  await expect(room.getByTestId('room-members').getByRole('listitem')).toHaveCount(2);
  await expect(theirs.locator('button')).toHaveCSS('opacity', '1');
  await b.mouse.move(0, 0); await b.waitForTimeout(700);
  expect((await new AxeBuilder({ page: b }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await room.getByRole('button', { name: 'Leave' }).click();
  await expect(b.getByText('You left the room')).toBeVisible();

  // host closes
  await a.reload();
  await a.getByTestId('room-card').filter({ hasText: 'Night owls' }).getByRole('button', { name: 'Open' }).click();
  await a.getByRole('dialog', { name: 'Night owls' }).getByRole('button', { name: 'Close room' }).click();
  await expect(a.getByTestId('room-card').filter({ hasText: 'Night owls' })).toHaveCount(0);

  // timetable
  await a.getByRole('radio', { name: 'Timetable' }).click();
  await a.getByLabel('From', { exact: true }).fill('09:00');
  await a.getByLabel('To', { exact: true }).fill('11:00');
  await a.getByRole('button', { name: 'Add class' }).click();
  await expect(a.getByTestId('slot-list')).toContainText('9:00 AM to 11:00 AM');
  await a.getByRole('button', { name: 'Save timetable' }).click();
  await expect(a.getByText('Timetable saved')).toBeVisible();
  const file = a.waitForEvent('download');
  await a.getByRole('button', { name: 'Add to phone calendar' }).click();
  expect((await file).suggestedFilename()).toBe('timetable.ics');
  await a.mouse.move(0, 0); await a.waitForTimeout(700);
  expect((await new AxeBuilder({ page: a }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await ctx.close();
});

test('timetable: sharing is opt-in; free time is refused until the other person shares, then only free windows show', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const a = await ctx.newPage();
  await login(a, 'ananya.kulkarni2@college.edu');
  await a.getByRole('link', { name: 'Find' }).first().click();
  await a.getByLabel('Search by name or USN').fill('Aarav');
  const card = a.getByTestId('person-card').filter({ hasText: 'Aarav Joshi' });
  await card.getByRole('button', { name: /connect with aarav/i }).click();
  await expect(card.getByTestId('status-pending')).toBeVisible();
  const b = await ctx.newPage();
  await login(b, 'aarav.joshi1@college.edu');
  await b.getByRole('button', { name: 'Accept request from Ananya Kulkarni' }).click();
  await expect(b.getByTestId('connections-list')).toContainText('Ananya');

  const addClass = async (p: typeof a, from: string, to: string) => {
    await p.goto('/study');
    await p.getByRole('radio', { name: 'Timetable' }).click();
    await p.getByLabel('From', { exact: true }).fill(from);
    await p.getByLabel('To', { exact: true }).fill(to);
    await p.getByRole('button', { name: 'Add class' }).click();
    await p.getByRole('button', { name: 'Save timetable' }).click();
    await expect(p.getByText('Timetable saved')).toBeVisible();
  };
  await addClass(a, '09:00', '11:00');
  await a.getByRole('button', { name: 'Find free time with Aarav Joshi' }).click();
  await expect(a.getByText(/has not shared a timetable/)).toBeVisible();

  await addClass(b, '10:00', '12:00');
  const toggle = b.getByRole('switch', { name: 'Let connections find free time with me' });
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await expect(b.getByText('Connections can now find free time with you')).toBeVisible();

  await a.getByRole('button', { name: 'Find free time with Aarav Joshi' }).click();
  const res = a.getByTestId('overlap-result');
  await expect(res).toContainText('Mon');
  await expect(res).toContainText('8:00 AM to 9:00 AM');
  await expect(res).toContainText('12:00 PM to 7:00 PM');
  await expect(res).not.toContainText('10:00 AM to');
  await ctx.close();
});

test('monitoring: an app error reaches the moderator Insights page, scrubbed and without a name', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const s = await ctx.newPage();
  await login(s, 'ananya.kulkarni2@college.edu');
  await s.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { error: new Error('Widget broke for a.b@college.edu') })));
  await s.waitForTimeout(500);
  const m = await ctx.newPage();
  await login(m, 'admin@college.edu');
  await m.goto('/admin');
  await m.getByRole('radio', { name: 'Insights' }).click();
  await expect(m.getByTestId('insight-totals')).toContainText('Students');
  await expect(m.getByTestId('error-list')).toContainText('Widget broke for [email]');
  await expect(m.getByTestId('error-list')).not.toContainText('college.edu');
  await expect(m.getByTestId('insight-signups')).toBeVisible();
  await ctx.close();
});
