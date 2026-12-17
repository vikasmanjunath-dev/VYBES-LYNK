import { expect, test } from '@playwright/test';
import { sizes } from './audit';
import { login, newCtx } from './helpers';

/** Phone widths are covered elsewhere. Tablet and desktop swap in the sidebar, which needs its own pass. */
const ROUTES = ['/dashboard', '/find', '/inbox', '/activity', '/search?q=di', '/calendar', '/circles', '/teamups', '/events', '/boards', '/study', '/feed', '/map', '/profile', '/safety'];

for (const [width, height, scheme] of [[768, 1024, 'light'], [1280, 800, 'dark'], [1728, 1000, 'light']] as const) {
  test(`every screen at ${width}px (${scheme}): no errors, no sideways scroll, 44 px controls`, async ({ browser }) => {
    test.setTimeout(180_000);
    const ctx = await newCtx(browser, { width, height, scheme });
    const page = await ctx.newPage();
    let at = '';
    page.on('pageerror', (e) => expect.soft(null, `${at}: ${e.message}`).not.toBeNull());
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|tile/i.test(m.text())) expect.soft(null, `${at}: ${m.text().slice(0, 160)}`).not.toBeNull(); });
    await login(page);
    for (const path of ROUTES) {
      at = path;
      await page.goto(path);
      await expect(page.locator('h1, h2').first(), path).toBeVisible();
      await page.waitForTimeout(700);
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${path}: horizontal overflow`).toBeLessThanOrEqual(0);
      expect.soft((await sizes(page)).filter((s) => s.w < 44 || s.h < 44).map((s) => `${s.label} ${s.w}x${s.h}`), `${path}: controls under 44 px`).toEqual([]);
    }
    await ctx.close();
  });
}
