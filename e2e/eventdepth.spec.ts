import { expect, test } from '@playwright/test';
import { DEMO_PASSWORD, newCtx } from './helpers';

async function login(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('College email').fill(email);
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}
const local = (offsetMin: number) => {
  const d = new Date(Date.now() + offsetMin * 60_000); const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

test('events depth: waitlist promotes, QR/code check-in, host stats, official club page', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const host = await ctx.newPage();
  await login(host, 'ananya.kulkarni2@college.edu');
  await host.goto('/events');
  await host.getByRole('button', { name: 'New event' }).click();
  const dlg = host.getByRole('dialog', { name: 'New event' });
  await dlg.getByLabel(/^Title/).fill('Door check-in demo');
  await dlg.getByLabel('Category').selectOption('club');
  await dlg.getByLabel(/^Starts/).fill(local(20));
  await dlg.getByLabel('Capacity (optional)').fill('2');
  await dlg.getByRole('button', { name: 'Post event' }).click();
  await expect(host).toHaveURL(/\/events\/.+/);
  const url = host.url();
  const code = (await host.getByTestId('checkin-code').innerText()).trim();
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  await expect(host.getByTestId('qr')).toBeVisible();

  const guests = ['aarav.joshi1@college.edu', 'vihaan.menon3@college.edu', 'diya.rao4@college.edu'];
  const pages = [];
  for (const g of guests) { const p = await ctx.newPage(); await login(p, g); await p.goto(url); pages.push(p); }
  for (const p of [pages[0]!, pages[1]!]) {
    await p.getByRole('button', { name: 'Going', exact: true }).click();
    await expect(p.getByTestId('event-actions').getByText("You're going")).toBeVisible();   // saved before the next guest looks
  }
  await pages[2]!.reload();
  await pages[2]!.getByRole('button', { name: 'Join waitlist' }).click();
  await expect(pages[2]!.getByText(/On the waitlist \(#1\)/)).toBeVisible();

  // a seat opens: the waitlisted guest is promoted
  await pages[0]!.getByRole('button', { name: 'Remove RSVP' }).click();
  await pages[2]!.reload();
  await expect(pages[2]!.getByText("You're going")).toBeVisible();

  // guest checks in with the code (wrong code first)
  const g = pages[2]!;
  await g.getByLabel('Check-in code').fill('WRONG1');
  await g.getByRole('button', { name: 'Check in' }).click();
  await expect(g.getByText(/code is not right/i)).toBeVisible();
  await g.getByLabel('Check-in code').fill(code.toLowerCase());
  await g.getByRole('button', { name: 'Check in' }).click();
  await expect(g.getByTestId('checked-in')).toBeVisible();

  // another guest arrives by scanning the QR (URL carries the code)
  await pages[1]!.goto(`${url}?checkin=${code}`);
  await expect(pages[1]!.getByTestId('checked-in')).toBeVisible();

  await host.reload();
  await expect(host.getByTestId('stat-going')).toHaveText('2');
  await expect(host.getByTestId('stat-checked-in')).toHaveText('2');
  await expect(host.getByTestId('event-stats')).not.toContainText('Aarav');
  expect(await host.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  // official club: a moderator marks the circle, the owner links the event
  await host.goto('/circles');
  await host.getByRole('button', { name: 'New circle' }).click();
  const cd = host.getByRole('dialog', { name: 'New circle' });
  await cd.getByLabel(/^Name/).fill('Robotics Club');
  await cd.getByLabel('Topic').selectOption('tech');
  await cd.getByLabel('What is it about?').fill('Building robots together.');
  await cd.getByRole('button', { name: 'Create circle' }).click();
  await expect(host).toHaveURL(/\/circles\/.+/);
  const circleUrl = host.url();

  const mod = await ctx.newPage();
  await login(mod, 'admin@college.edu');
  await mod.goto(circleUrl);
  await mod.getByRole('button', { name: /^More actions for/ }).click();
  await mod.getByRole('menuitem', { name: 'Mark as official club' }).click();
  await expect(mod.getByTestId('official-badge').first()).toBeVisible();

  await host.goto(url);
  await host.getByLabel('Show on a club page').selectOption({ label: 'Robotics Club' });
  await expect(host.getByTestId('event-club')).toContainText('Robotics Club');
  await host.goto(circleUrl);
  await expect(host.getByTestId('club-events')).toContainText('Door check-in demo');
  await expect(host.getByTestId('official-badge').first()).toBeVisible();
  await ctx.close();
});
