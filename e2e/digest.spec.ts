import { expect, test } from '@playwright/test';
import { DEMO_PASSWORD, newCtx } from './helpers';

test('digest: RSVP shows "Your week" once; dismiss keeps it away', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const a = await ctx.newPage();
  await a.goto('/login');
  await a.getByLabel('College email').fill('aarav.joshi1@college.edu');
  await a.getByLabel('Password').fill(DEMO_PASSWORD);
  await a.getByRole('button', { name: 'Log in' }).click();
  await expect(a).toHaveURL(/\/dashboard/);
  await expect(a.getByTestId('weekly-digest')).toHaveCount(0);

  await a.goto('/events');
  await a.getByTestId('event-card').first().getByRole('link').click();
  await a.getByRole('button', { name: 'Going', exact: true }).click();
  await expect(a.getByText("You're going").first()).toBeVisible();

  await a.goto('/dashboard');
  const digest = a.getByTestId('weekly-digest');
  await expect(digest).toContainText("1 event you're going to this week");
  await digest.getByRole('link', { name: /event you're going to/ }).click();
  await expect(a).toHaveURL(/\/events$/);
  await a.goto('/dashboard');
  await a.getByRole('button', { name: 'Dismiss your week summary' }).click();
  await expect(digest).toHaveCount(0);
  await a.reload();
  await expect(a.getByTestId('active-count')).toBeVisible();
  await expect(a.getByTestId('weekly-digest')).toHaveCount(0);
  await ctx.close();
});

test('join poster and invite: public QR page, profile invite section', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const p = await ctx.newPage();
  await p.goto('/join');
  await expect(p.getByRole('heading', { name: /^Join .* on Vybes Lynk$/ })).toBeVisible();
  await expect(p.getByTestId('qr')).toBeVisible();
  await expect(p.getByTestId('join-url')).toHaveText(/\/signup$/);
  await expect(p.getByRole('img', { name: /^QR code that opens .*\/signup$/ })).toBeVisible();
  await p.getByRole('link', { name: 'Sign up' }).click();
  await expect(p).toHaveURL(/\/signup$/);

  await p.goto('/login');
  await p.getByLabel('College email').fill('ananya.kulkarni2@college.edu');
  await p.getByLabel('Password').fill(DEMO_PASSWORD);
  await p.getByRole('button', { name: 'Log in' }).click();
  await expect(p).toHaveURL(/\/dashboard/);
  await p.goto('/profile');
  await expect(p.getByTestId('invite-url')).toHaveText(/\/signup$/);
  await p.getByRole('link', { name: 'QR poster' }).click();
  await expect(p).toHaveURL(/\/join$/);
  await expect(p.getByTestId('qr')).toBeVisible();
  await ctx.close();
});
