import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('an open dialog freezes the page behind it and lets go on close', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 700, scheme: 'light' });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.goto('/events');
  await p.getByRole('button', { name: /post|new|create/i }).first().click();
  await expect(p.getByRole('dialog')).toBeVisible();
  expect(await p.locator('#main').evaluate((m) => getComputedStyle(m).overflowY)).toBe('hidden');
  expect(await p.getByRole('dialog').evaluate((d) => getComputedStyle(d).overscrollBehaviorY)).toBe('contain');
  await p.keyboard.press('Escape');
  await expect(p.getByRole('dialog')).toBeHidden();
  expect(await p.locator('#main').evaluate((m) => getComputedStyle(m).overflowY)).toBe('auto');
  await ctx.close();
});
