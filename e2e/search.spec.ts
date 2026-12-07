import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('search everything: short text waits, results are grouped and open the right page', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780 });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.getByRole('link', { name: /Search people, circles, events and teamups/ }).click();
  await expect(p).toHaveURL(/\/search/);
  const box = p.getByLabel('Search everything');
  await box.fill('A');
  await expect(p.getByText('Type at least 2 letters.')).toBeVisible();
  await box.fill('Ananya');
  const results = p.getByTestId('search-results');
  await expect(results.getByRole('heading', { name: 'People' })).toBeVisible();
  await expect(p).toHaveURL(/q=Ananya/);
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await p.mouse.move(0, 0); await p.waitForTimeout(700);
  const axe = await new AxeBuilder({ page: p }).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await results.getByRole('link', { name: /Ananya/ }).first().click();
  await expect(p).toHaveURL(/\/u\//);
  await p.goto('/search');
  await p.getByLabel('Search everything').fill('zzzzqq');
  await expect(p.getByText('Nothing found')).toBeVisible();
  await ctx.close();
});
