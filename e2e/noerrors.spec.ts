import { expect, test, type Page } from '@playwright/test';
import { login, newCtx } from './helpers';

const STUDENT = ['/dashboard', '/find', '/inbox', '/activity', '/search?q=di', '/calendar', '/circles', '/teamups', '/events', '/boards', '/study', '/feed', '/map', '/profile', '/safety', '/join', '/terms', '/privacy', '/no-such-page',
  '/events/nope', '/circles/nope', '/teamups/nope', '/u/nope', '/chat/nope'];

async function walk(p: Page, paths: string[]) {
  const problems: string[] = [];
  let at = '';
  p.on('pageerror', (e) => problems.push(`${at}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|tile/i.test(m.text())) problems.push(`${at}: ${m.text().slice(0, 160)}`); });
  for (const path of paths) {
    at = path;
    await p.goto(path);
    await expect(p.locator('h1, h2').first(), path).toBeVisible();
    await p.waitForTimeout(700);
    if (!(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))) problems.push(`${path}: horizontal scroll`);
    if (await p.getByText('Something went wrong').count()) problems.push(`${path}: error screen`);
  }
  return problems;
}

for (const lang of ['en', 'kn'] as const) {
  test(`every screen loads without errors or sideways scroll at 320px (${lang})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const ctx = await newCtx(browser, { width: 320, height: 640 });
    await ctx.addInitScript((l) => localStorage.setItem('vl-lang', l), lang);
    const p = await ctx.newPage();
    if (lang === 'en') await login(p, 'aarav.joshi1@college.edu');
    else {
      await p.goto('/login');
      await p.locator('input[type="email"]').fill('aarav.joshi1@college.edu');
      await p.locator('input[type="password"]').fill('Vybes@123');
      await p.locator('form button[type="submit"]').click();
      await expect(p).toHaveURL(/dashboard/);
    }
    expect(await walk(p, STUDENT)).toEqual([]);
    await ctx.close();
  });
}

test('every screen holds up at the largest text size on a 320px phone, dark', async ({ browser }) => {
  test.setTimeout(180_000);
  const ctx = await newCtx(browser, { width: 320, height: 640, scheme: 'dark' });
  await ctx.addInitScript(() => localStorage.setItem('vl-textsize', 'xlarge'));
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  expect(await walk(p, STUDENT)).toEqual([]);
  await ctx.close();
});

test('moderator area loads without errors', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 700 });
  const p = await ctx.newPage();
  await login(p, 'admin@college.edu');
  expect(await walk(p, ['/admin'])).toEqual([]);
  await ctx.close();
});
