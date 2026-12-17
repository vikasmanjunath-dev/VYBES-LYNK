import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { login, newCtx } from './helpers';

test('an empty inbox offers a way forward and passes the audit', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 768, height: 320, scheme: 'light' });   // short screen: the page scrolls
  const p = await ctx.newPage();
  await login(p);
  await p.goto('/inbox');
  const find = p.locator('#main a[href="/find"]');
  await expect(find).toBeVisible();
  await audit(p, 'empty inbox');
});
