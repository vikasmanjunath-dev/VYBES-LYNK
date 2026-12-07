import { expect, test } from '@playwright/test';
import { goTab, login, newCtx } from './helpers';

test('going back returns to the same place in a long list', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 640 });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await goTab(p, 'Find');
  const main = p.locator('#main');
  await expect.poll(() => main.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(600);
  await main.evaluate((el) => el.scrollTo(0, 500));
  await p.waitForTimeout(300);
  await main.evaluate(() => (Array.from(document.querySelectorAll<HTMLAnchorElement>('#main a[href^="/u/"]')).find((a) => a.getBoundingClientRect().top > 100))!.click());
  await expect(p).toHaveURL(/\/u\//);
  await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBe(0);
  await p.goBack();
  await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBeGreaterThan(400);
  await ctx.close();
});
