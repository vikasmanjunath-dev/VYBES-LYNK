import { expect, test } from '@playwright/test';
import { DEMO_PASSWORD, newCtx } from './helpers';

async function login(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('College email').fill(email);
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`saved search and match explainer work at 360px (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 780, scheme });
    const page = await ctx.newPage();
    await login(page, 'ananya.kulkarni2@college.edu');
    await page.goto('/find');
    await page.getByRole('button', { name: /Filters/ }).click();
    await page.getByLabel('Year', { exact: true }).selectOption('2');
    await page.getByRole('button', { name: 'Save search' }).click();
    const dlg = page.getByRole('dialog', { name: 'Save this search' });
    await dlg.getByLabel('Name').fill('Second years');
    await dlg.getByRole('button', { name: 'Save' }).click();
    const chip = page.getByRole('button', { name: 'Run saved search Second years' });
    await expect(chip).toBeVisible();
    await page.getByRole('button', { name: 'Clear all' }).click();
    await chip.click();
    await expect(page.getByLabel('Year', { exact: true })).toHaveValue('2');
    await page.getByRole('button', { name: 'Delete saved search Second years' }).click();
    await expect(chip).toHaveCount(0);

    await page.getByRole('radio', { name: 'For you' }).click();
    const why = page.getByRole('button', { name: /^Why / }).first();
    await expect(why).toBeVisible();
    await why.click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByTestId('match-parts')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Through your connections' }).click();
    await expect(page.getByRole('button', { name: 'Through your connections' })).toHaveAttribute('aria-pressed', 'true');
    await ctx.close();
  });
}

test('vibe quiz: 12 taps give an archetype that shows on the profile', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844, scheme: 'light' });
  const page = await ctx.newPage();
  await login(page, 'ananya.kulkarni2@college.edu');
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Take quiz' }).click();
  const quiz = page.getByTestId('vibe-quiz');
  for (let i = 0; i < 12; i++) {
    await expect(quiz).toContainText(`${i + 1}/12`);
    await quiz.getByRole('button').nth(0).click();
  }
  const result = page.getByTestId('quiz-result');
  await expect(result.getByTestId('archetype')).toContainText('The Grind Starter');
  await result.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByTestId('archetype')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retake' })).toBeVisible();
  await ctx.close();
});

test('map: "live for 1 hour" shows the end time and can be changed or cleared', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844, scheme: 'light' });
  const a = await ctx.newPage();
  await login(a, 'ananya.kulkarni2@college.edu');
  await a.getByRole('link', { name: 'Map' }).first().click();
  const sw = a.getByRole('switch', { name: 'Go live' });
  if ((await sw.getAttribute('aria-checked')) === 'true') { await sw.click(); await expect(a.getByTestId('live-status')).toContainText('You are hidden'); }
  await a.getByTestId('live-for').selectOption('60');
  await sw.click();
  const agree = a.getByRole('dialog', { name: /share your location/i }).getByRole('button', { name: /I agree/ });
  await agree.click({ timeout: 4000 }).catch(() => undefined);
  const status = a.getByTestId('live-status');
  await expect(status).toContainText(/You are live until \d{1,2}:\d{2}/, { timeout: 15_000 });
  await a.getByTestId('live-for').selectOption('');
  await expect(status).toContainText(/^You are live\. /);
  await a.getByRole('switch', { name: 'Go live' }).click();
  await expect(status).toContainText('You are hidden');
  await ctx.close();
});
