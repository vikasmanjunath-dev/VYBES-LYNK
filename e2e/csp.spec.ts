import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { goTab, login, newCtx } from './helpers';

/**
 * S-01: the CSP we ship (vercel.json) must not break the app. The preview server does not send vercel.json headers, so this test
 * adds them to every response and fails on any "Refused to ..." violation while walking the main screens.
 */
const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
const csp: string = vercel.headers[0].headers.find((h: { key: string }) => h.key === 'Content-Security-Policy').value;

test('the shipped Content-Security-Policy produces no violations across the main screens', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const page = await ctx.newPage();
  const violations: string[] = [];
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  page.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) violations.push(m.text()); });
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).host !== `localhost:${process.env.PW_PORT ?? 4173}`) return route.fallback();   // map tiles are stubbed at the context level
    const res = await route.fetch();
    await route.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': csp } });
  });

  await login(page);
  for (const tab of ['Find', 'Map', 'Profile', 'Dashboard'] as const) {
    await goTab(page, tab);
    await page.waitForTimeout(400);
  }
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const fromDom = await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []);
  // The demo build draws OpenStreetMap tiles; production uses MapTiler, so the shipped policy rightly omits that host.
  expect([...violations, ...fromDom].filter((v) => !v.includes('tile.openstreetmap.org'))).toEqual([]);
  await ctx.close();
});
