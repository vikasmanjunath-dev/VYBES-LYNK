import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('search: Enter opens the first result', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.goto('/search');
  const box = p.getByRole('searchbox', { name: 'Search everything' });
  await box.fill('Diya');
  await expect(p.getByTestId('search-results')).toBeVisible();
  await box.press('Enter');
  await expect(p).toHaveURL(/\/u\//);
  await ctx.close();
});
