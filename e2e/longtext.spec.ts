import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('long unbroken text does not widen any screen', async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await newCtx(browser, { width: 360, height: 740 });
  const page = await ctx.newPage();
  await login(page);
  for (const p of ['/boards', '/events', '/teamups', '/circles', '/feed']) { await page.goto(p); await page.waitForTimeout(800); }
  await page.evaluate(() => {
    const long = 'https://example.com/' + 'a'.repeat(70);
    const walk = (o: unknown): void => {
      if (!o || typeof o !== 'object') return;
      for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
        if (typeof v === 'string' && ['title', 'details', 'body', 'bio', 'description', 'venue', 'meet_note', 'subject', 'full_name'].includes(k) && v) (o as Record<string, unknown>)[k] = long;
        else walk(v);
      }
    };
    for (const k of Object.keys(localStorage)) {
      try { const o = JSON.parse(localStorage.getItem(k)!); walk(o); localStorage.setItem(k, JSON.stringify(o)); } catch { /* not json */ }
    }
  });
  const bad: string[] = [];
  const check = async (p: string) => {
    await page.goto(p); await page.waitForTimeout(1200);
    const r = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      const hit = [...document.querySelectorAll('main p, main h1, main h2, main h3, main li, main a, main span')]
        .filter((e) => e.textContent?.includes('aaaaaaaaaaaa') && !e.closest('[class*="overflow-x"]'))
        .filter((e) => e.getBoundingClientRect().right > w + 1 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'visible' && e.clientWidth > 0));
      return { seen: document.body.innerText.includes('aaaaaaaaaaaa'), n: hit.length, first: hit[0] ? `${hit[0].tagName}.${String(hit[0].className).slice(0, 60)}` : '' };
    });
    if (r.n) bad.push(p);
  };
  for (const p of ['/dashboard', '/boards', '/events', '/teamups', '/circles', '/feed', '/find', '/inbox']) await check(p);
  for (const list of ['/events', '/teamups', '/circles']) {
    await page.goto(list); await page.waitForTimeout(800);
    const href = await page.locator(`main a[href^="${list}/"]`).first().getAttribute('href').catch(() => null);
    if (href) await check(href);
  }
  expect(bad).toEqual([]);
});
