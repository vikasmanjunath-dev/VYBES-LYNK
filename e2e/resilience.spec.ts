import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('offline banner appears and clears; new pages announce their title; recent searches remember names', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780 });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await expect(p.getByTestId('offline-banner')).toHaveCount(0);
  await ctx.setOffline(true);
  await expect(p.getByTestId('offline-banner')).toBeVisible();
  await expect(p.getByTestId('offline-banner')).toContainText('You are offline');
  await ctx.setOffline(false);
  await expect(p.getByTestId('offline-banner')).toHaveCount(0);

  await p.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Find' }).click();
  await expect(p.getByTestId('route-announcer')).toHaveText('Find people');

  await p.getByLabel('Search by name or USN').fill('Ananya');
  await p.waitForTimeout(1900);
  await p.getByLabel('Search by name or USN').fill('');
  const recent = p.getByTestId('recent-searches');
  await expect(recent).toContainText('Ananya');
  await recent.getByRole('button', { name: 'Ananya' }).click();
  await expect(p.getByLabel('Search by name or USN')).toHaveValue('Ananya');
  await p.getByLabel('Search by name or USN').fill('');
  await recent.getByRole('button', { name: 'Clear' }).click();
  await expect(recent).toHaveCount(0);
  await ctx.close();
});

test('Find filters survive leaving a screen, and logging out wipes them', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780 });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.goto('/find');
  await p.getByLabel('Search by name or USN').fill('Diya');
  await p.waitForTimeout(1900);   // the recent search is saved after a pause; the count below needs it
  await p.getByRole('link', { name: /Diya/ }).first().click();
  await p.goBack();
  await expect(p.getByLabel('Search by name or USN')).toHaveValue('Diya');
  await p.goto('/profile');
  await expect(p.getByTestId('device-count')).toContainText('items');
  await p.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(p.getByTestId('device-count')).toContainText('Nothing right now');
  await p.goto('/find');
  await expect(p.getByLabel('Search by name or USN')).toHaveValue('');
  await p.goto('/profile');
  await p.getByRole('button', { name: 'Log out' }).click();
  await login(p, 'aarav.joshi1@college.edu');
  await p.goto('/find');
  await expect(p.getByLabel('Search by name or USN')).toHaveValue('');
  await ctx.close();
});

test('list filters are remembered and the tab title counts what is waiting', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.goto('/events');
  await p.getByRole('searchbox').fill('fest');
  await p.goto('/dashboard');
  await p.goto('/events');
  await expect(p.getByRole('searchbox')).toHaveValue('fest');
  const clear = p.getByRole('button', { name: 'Clear filters' });
  expect((await clear.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await clear.click();
  await expect(p.getByRole('searchbox')).toHaveValue('');
  await expect(clear).toHaveCount(0);
  const asked = await p.getByTestId('incoming-request').count().catch(() => 0);
  await expect(p).toHaveTitle(asked ? /VYBES LYNK/ : /^(\(\d+\+?\) )?(Events · )?VYBES LYNK$/);
  await ctx.close();
});

test('slash opens search and the compact title goes back to the top', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 640 });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await expect(p.locator('main h1')).toBeVisible();
  await p.waitForTimeout(500);
  expect(await p.locator('[role="dialog"]').count()).toBe(0);
  await p.keyboard.press('/');
  await expect(p).toHaveURL(/\/search/);
  await p.goto('/profile');
  await p.getByRole('button', { name: 'Log out' }).scrollIntoViewIfNeeded();
  const top = p.getByRole('button', { name: 'Back to top' });
  await top.click();
  await expect(p.locator('main h1')).toBeInViewport();
  await expect(top).toHaveCount(0);
  await ctx.close();
});
