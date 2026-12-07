import { expect, test } from '@playwright/test';
import { DEMO_PASSWORD, newCtx } from './helpers';

async function login(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('College email').fill(email);
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test('team-ups: post, apply, accept, team, report, admin hide', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const a = await ctx.newPage();
  await login(a, 'ananya.kulkarni2@college.edu');
  await a.getByRole('link', { name: 'Circles' }).first().click();
  await a.getByRole('radio', { name: 'Team-ups' }).click();
  await expect(a).toHaveURL(/\/teamups$/);
  await a.getByRole('button', { name: 'New post' }).click();
  const dlg = a.getByRole('dialog', { name: 'New team-up post' });
  await expect(dlg.getByRole('button', { name: 'Post' })).toBeDisabled();
  await dlg.getByLabel(/^Title/).fill('Graph theory crash course');
  await dlg.getByLabel('Subject (optional)').fill('Discrete');
  await dlg.getByLabel('People wanted').selectOption('1');
  await dlg.getByRole('button', { name: 'Post' }).click();
  await expect(a).toHaveURL(/\/teamups\/.+/);
  await expect(a.getByTestId('places')).toHaveText('0 of 1 place taken');
  const url = a.url();

  const b = await ctx.newPage();
  await login(b, 'aarav.joshi1@college.edu');
  await b.goto('/teamups');
  await b.getByLabel('Search team-ups').fill('graph theory');
  await b.getByTestId('teamup-card').getByRole('link', { name: 'Graph theory crash course' }).click();
  await b.getByRole('button', { name: "I'm in" }).click();
  await b.getByRole('dialog').getByLabel(/short note/i).fill('I did this last sem');
  await b.getByRole('dialog').getByRole('button', { name: 'Send' }).click();
  await expect(b.getByText('Waiting for a reply')).toBeVisible();
  await expect(b.getByTestId('teamup-team')).toHaveCount(0);

  await a.goto(url);
  const row = a.getByRole('listitem', { name: /Answer from Aarav/ });
  await expect(row).toContainText('I did this last sem');
  await a.getByRole('button', { name: /^Accept Aarav/ }).click();
  await expect(a.getByTestId('places')).toHaveText('1 of 1 place taken');
  await expect(a.getByTestId('teamup-team')).toContainText('Aarav Joshi');

  await b.goto(url);
  await expect(b.getByText("You're in").first()).toBeVisible();
  await expect(b.getByTestId('teamup-team')).toContainText('Ananya');

  const c = await ctx.newPage();
  await login(c, 'vihaan.menon3@college.edu');
  await c.goto(url);
  await expect(c.getByText('This team is full.')).toBeVisible();
  await c.getByRole('button', { name: /^More actions for/ }).click();
  await c.getByRole('menuitem', { name: 'Report this post' }).click();
  await c.getByRole('dialog').getByLabel('What is wrong?').fill('Looks like spam');
  await c.getByRole('dialog').getByRole('button', { name: 'Send report' }).click();
  await expect(c.getByText('Report sent')).toBeVisible();

  const mod = await ctx.newPage();
  await login(mod, 'admin@college.edu');
  await mod.goto('/admin');
  await mod.getByRole('radio', { name: 'Team-ups' }).click();
  await expect(mod.getByTestId('teamup-reports')).toContainText('Graph theory crash course');
  await mod.getByRole('button', { name: 'Hide post Graph theory crash course' }).click();
  await mod.getByRole('dialog').getByRole('button', { name: 'Hide post' }).click();
  await expect(mod.getByText('No open post reports.')).toBeVisible();
  await c.goto(url);
  await expect(c.getByText("This post isn't available")).toBeVisible();
  await ctx.close();
});
