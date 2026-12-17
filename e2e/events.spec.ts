import { expect, test } from '@playwright/test';
import { DEMO_PASSWORD, newCtx } from './helpers';

async function login(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('College email').fill(email);
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}
const local = (offsetH: number) => {
  const d = new Date(Date.now() + offsetH * 3600_000); const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

test('events: post, RSVP with capacity, friends going, cancel, report, admin hide', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const a = await ctx.newPage();
  await login(a, 'ananya.kulkarni2@college.edu');
  await a.getByRole('link', { name: 'Circles' }).first().click();
  await a.getByRole('radio', { name: 'Events' }).click();
  await expect(a).toHaveURL(/\/events$/);
  await a.getByRole('button', { name: 'New event' }).click();
  const dlg = a.getByRole('dialog', { name: 'New event' });
  await expect(dlg.getByRole('button', { name: 'Post event' })).toBeDisabled();
  await dlg.getByLabel(/^Title/).fill('Rooftop jam session');
  await dlg.getByLabel('Category').selectOption('cultural');
  await dlg.getByLabel(/^Starts/).fill(local(30));
  await dlg.getByLabel('Venue (optional)').fill('Terrace');
  await dlg.getByLabel('Capacity (optional)').fill('1');
  await expect(dlg.getByText(/Leave empty for no limit, or 2-1000/)).toBeVisible();
  await dlg.getByLabel('Capacity (optional)').fill('2');
  await dlg.getByRole('button', { name: 'Post event' }).click();
  await expect(a).toHaveURL(/\/events\/.+/);
  await expect(a.getByTestId('going')).toHaveText('0 of 2 going');
  const url = a.url();

  const b = await ctx.newPage();
  await login(b, 'aarav.joshi1@college.edu');
  await b.goto('/events');
  await b.getByLabel('Search events').fill('rooftop');
  await b.getByTestId('event-card').getByRole('link', { name: 'Rooftop jam session' }).click();
  await b.getByRole('button', { name: 'Going', exact: true }).click();
  await expect(b.getByText("You're going").first()).toBeVisible();
  await expect(b.getByTestId('going')).toHaveText('1 of 2 going');

  const c = await ctx.newPage();
  await login(c, 'vihaan.menon3@college.edu');
  await c.goto(url);
  await c.getByRole('button', { name: 'Going', exact: true }).click();
  await expect(c.getByTestId('going')).toHaveText('2 of 2 going');

  const d = await ctx.newPage();
  await login(d, 'diya.rao4@college.edu');
  await d.goto(url);
  await expect(d.getByRole('button', { name: 'Join waitlist' })).toBeVisible();
  await d.getByRole('button', { name: 'Interested' }).click();
  await expect(d.getByText('Interested').first()).toBeVisible();
  await d.getByRole('button', { name: /^More actions for/ }).click();
  await d.getByRole('menuitem', { name: 'Report this event' }).click();
  await d.getByRole('dialog').getByLabel('What is wrong?').fill('Looks like spam');
  await d.getByRole('dialog').getByRole('button', { name: 'Send report' }).click();
  await expect(d.getByText('Report sent')).toBeVisible();

  await b.goto('/events');
  await b.getByRole('radio', { name: 'My RSVPs' }).click();
  await expect(b.getByTestId('event-list')).toContainText('Rooftop jam session');

  await a.getByRole('button', { name: 'Cancel event' }).click();
  await a.getByRole('dialog').getByRole('button', { name: 'Cancel event' }).click();
  await expect(a.getByText('This event was cancelled.')).toBeVisible();
  await b.goto(url);
  await expect(b.getByText('This event was cancelled.')).toBeVisible();
  await d.goto(url);
  await expect(d.getByText('This event was cancelled.')).toBeVisible();
  await a.getByRole('button', { name: 'Bring it back' }).click();
  await expect(a.getByRole('button', { name: 'Cancel event' })).toBeVisible();

  const mod = await ctx.newPage();
  await login(mod, 'admin@college.edu');
  await mod.goto('/admin');
  await mod.getByRole('radio', { name: 'Events' }).click();
  await expect(mod.getByTestId('event-reports')).toContainText('Rooftop jam session');
  await expect(mod.getByTestId('event-reports')).toContainText('waiting under 1 h');
  await expect(mod.getByTestId('queue-summary')).toHaveText('1 open, 0 waiting over 24 h');
  await mod.getByRole('button', { name: 'Hide event Rooftop jam session' }).click();
  await mod.getByRole('dialog').getByRole('button', { name: 'Hide event' }).click();
  await expect(mod.getByText('No open event reports.')).toBeVisible();
  await c.goto(url);
  await expect(c.getByText("This event isn't available")).toBeVisible();
  await ctx.close();
});

test('events: joining a seeded event; non-connections see no friends going', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const a = await ctx.newPage();
  await login(a, 'aarav.joshi1@college.edu');
  await a.goto('/events');
  await a.getByTestId('event-card').first().getByRole('link').click();
  await a.getByRole('button', { name: 'Going', exact: true }).click();
  await expect(a.getByText("You're going").first()).toBeVisible();
  await expect(a.getByTestId('friends-going')).toHaveCount(0);
  await ctx.close();
});
