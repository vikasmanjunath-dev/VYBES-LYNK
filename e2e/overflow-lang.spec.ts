import { expect, test, type Page } from '@playwright/test';
import { sizes } from './audit';
import { login, newCtx } from './helpers';

/** Kannada and Hindi words are longer than English: on a narrow phone, detail pages must not scroll sideways or shrink controls. */
async function fits(page: Page, label: string) {
  await page.waitForTimeout(800);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect.soft(overflow, `${label}: horizontal overflow`).toBeLessThanOrEqual(0);
  expect.soft((await sizes(page)).filter((s) => s.w < 44 || s.h < 44).map((s) => `${s.label} ${s.w}x${s.h}`), `${label}: controls under 44 px`).toEqual([]);
}

for (const [lang, size] of [['kn', ''], ['hi', ''], ['en', 'xlarge'], ['kn', 'xlarge']] as const) {
  test(`detail pages fit at 320px (${lang}${size ? ', largest text' : ''})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const ctx = await newCtx(browser, { width: 320, height: 700 });
    const page = await ctx.newPage();
    await login(page);
    await page.evaluate(([l, z]) => { localStorage.setItem('vl-lang', l!); if (z) localStorage.setItem('vl-textsize', z); }, [lang, size]);
    for (const [list, prefix] of [['/circles', '/circles/'], ['/events', '/events/'], ['/teamups', '/teamups/']] as const) {
      await page.goto(list);
      await page.locator(`main a[href^="${prefix}"]`).first().click();
      await expect(page).toHaveURL(new RegExp(prefix));
      await fits(page, `${prefix} ${lang}`);
    }
    for (const path of ['/circles', '/events', '/teamups', '/activity', '/search?q=a', '/dashboard', '/find', '/find?tab=foryou', '/inbox', '/calendar', '/safety', '/profile', '/boards', '/feed', '/study', '/map']) {
      await page.goto(path);
      await expect(page.locator('main')).toBeVisible();
      await fits(page, `${path} ${lang}`);
    }
    await ctx.close();
  });
}
