import { expect, test } from '@playwright/test';
import { DEMO_PASSWORD, newCtx } from './helpers';

async function login(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('College email').fill(email);
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test('trust: badges, mutual connections, icebreakers, quiet hours and report outcomes', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  // connect A with B and with C; C connects with B => A and C share B (mutual)
  const a = await ctx.newPage();
  await login(a, 'aarav.joshi1@college.edu');
  const c = await ctx.newPage();
  await login(c, 'vihaan.menon3@college.edu');
  const b = await ctx.newPage();
  await login(b, 'ananya.kulkarni2@college.edu');
  for (const p of [a, c]) {
    await p.goto('/find');
    await p.getByLabel(/search/i).first().fill('Ananya');
    const card = p.getByRole('article', { name: 'Ananya Kulkarni' });
    await card.getByRole('button', { name: /^Connect/ }).click();
    await expect(card.getByText('Requested')).toBeVisible();
  }
  await b.goto('/dashboard');
  for (let i = 0; i < 2; i++) {
    await b.getByRole('button', { name: /^Accept/ }).first().click();
    await b.waitForTimeout(400);
  }
  await a.goto('/find');
  await a.getByLabel(/search/i).first().fill('Vihaan');
  await a.getByRole('article', { name: 'Vihaan Menon' }).getByRole('link', { name: 'Vihaan Menon' }).click();
  await expect(a.getByTestId('badges')).toBeVisible();
  await expect(a.getByTestId('mutuals')).toContainText('1 mutual connection: Ananya');

  // icebreakers in a fresh chat fill the composer
  await a.goto('/find');
  await a.getByLabel(/search/i).first().fill('Ananya');
  await a.getByRole('article', { name: 'Ananya Kulkarni' }).getByRole('link', { name: 'Ananya Kulkarni' }).click();
  await a.getByRole('link', { name: 'Message' }).click();
  const starters = a.getByTestId('icebreakers').getByRole('button');
  await expect(starters).toHaveCount(3);
  const line = await starters.first().innerText();
  await starters.first().click();
  await expect(a.getByRole('textbox', { name: 'Message' })).toHaveValue(line);

  // quiet hours persist across reloads
  await a.goto('/profile');
  await a.getByRole('switch', { name: 'Quiet hours' }).click();
  await expect(a.getByLabel('From')).toHaveValue('22:00');
  await a.reload();
  await expect(a.getByRole('switch', { name: 'Quiet hours' })).toBeChecked();

  // a report shows up under My reports as open
  await a.goto('/find');
  await a.getByLabel(/search/i).first().fill('Diya');
  await a.getByRole('article', { name: 'Diya Rao' }).getByRole('link', { name: 'Diya Rao' }).click(); // the profile page does not re-render under an open menu
  await a.getByRole('button', { name: /^More actions/ }).click();
  await a.getByRole('menuitem', { name: /^Report/ }).click();
  await a.getByRole('dialog').getByRole('button', { name: 'Send report' }).click();
  await expect(a.getByText('Report sent')).toBeVisible();
  await a.goto('/profile');
  await expect(a.getByTestId('my-reports')).toContainText('Waiting for a moderator');
  await ctx.close();
});
