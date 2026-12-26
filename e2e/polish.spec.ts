import { expect, test } from '@playwright/test';
import { DEMO_PASSWORD, login, newCtx } from './helpers';

test('tapping the tab you are on goes back to the top', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 600, reducedMotion: true });
  const page = await ctx.newPage();
  await login(page);
  const main = page.locator('#main');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect.poll(() => main.evaluate((m) => { m.scrollTo(0, 600); return m.scrollTop; })).toBeGreaterThan(200);
  await page.getByRole('link', { name: 'Dashboard' }).first().click();
  await expect.poll(() => main.evaluate((m) => m.scrollTop)).toBe(0);
  await ctx.close();
});

test('a shared link survives the trip through sign-up and log-in screens', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const page = await ctx.newPage();
  await page.goto('/events');
  await expect(page).toHaveURL(/\/login/);
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page).toHaveURL(/\/signup/);
  await page.getByRole('link', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();   // the sign-up screen has an email field too, and the address changes first
  await page.getByLabel('College email').fill('aarav.joshi1@college.edu');
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/events$/);
  await ctx.close();
});

test('a change of language or theme in one tab reaches the other', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const one = await ctx.newPage();
  await login(one);
  const two = await ctx.newPage();
  await two.goto('/login');
  await one.evaluate(() => { localStorage.setItem('vl-lang', 'kn'); localStorage.setItem('vl-theme', 'dark'); localStorage.setItem('vl-textsize', 'large'); });
  await expect(two.locator('html')).toHaveAttribute('lang', 'kn');
  await expect(two.locator('html')).toHaveClass(/dark/);
  await expect.poll(() => two.evaluate(() => document.documentElement.style.fontSize)).toBe('112.5%');
  await ctx.close();
});

test('dialog buttons stay inside at 320 px with the longest words and largest text', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 320, height: 640, reducedMotion: true });
  const page = await ctx.newPage();
  await login(page);
  await page.evaluate(() => { localStorage.setItem('vl-lang', 'kn'); localStorage.setItem('vl-textsize', 'xlarge'); });
  for (const path of ['/circles', '/events', '/teamups', '/boards']) {
    await page.goto(path);
    await page.locator('main button:visible').first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect.poll(() => dialog.evaluate((d) => {
      const r = d.getBoundingClientRect(), pad = 16;   // the dialog's own margin is 20 px
      return [...d.querySelectorAll('button')].filter((b) => { const x = b.getBoundingClientRect(); return x.left < r.left + pad || x.right > r.right - pad; }).map((b) => b.textContent);
    }), { message: path }).toEqual([]);
    await page.keyboard.press('Escape');
  }
  await ctx.close();
});

test('high-contrast mode still shows switches, edges and what is selected', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844, reducedMotion: true });
  const page = await ctx.newPage();
  await page.emulateMedia({ forcedColors: 'active' });
  await login(page);
  await page.goto('/events');
  const bg = (l: ReturnType<typeof page.locator>) => l.evaluate((e) => getComputedStyle(e).backgroundColor);
  const tabs = page.getByRole('radiogroup').first().getByRole('radio');
  await expect(tabs.first()).toBeVisible();
  const on = page.getByRole('radiogroup').first().getByRole('radio', { checked: true });
  const off = page.getByRole('radiogroup').first().getByRole('radio', { checked: false }).first();
  expect(await bg(on)).not.toBe(await bg(off));
  expect(await page.locator('main .card').first().evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe('1px');
  await page.goto('/map');
  const live = page.getByRole('switch', { name: 'Go live' });
  await expect(live).toBeVisible();
  expect(await live.evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe('2px');
  await ctx.close();
});

test('a phone turned sideways keeps every map button on screen', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 640, height: 360, reducedMotion: true });
  const page = await ctx.newPage();
  await login(page);
  await page.goto('/map');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const boxes = async () => Promise.all(['Locate me', 'Show whole campus', 'Map layers', 'Turn on ghost mode (hide me)'].map((n) => page.getByRole('button', { name: n }).boundingBox()));
  await expect(page.getByRole('button', { name: 'Map layers' })).toBeVisible();
  await page.waitForTimeout(600);
  const floor = (await nav.boundingBox())!.y;
  for (const b of await boxes()) { expect(b!.y).toBeGreaterThanOrEqual(0); expect(b!.y + b!.height).toBeLessThanOrEqual(floor); }
  await page.getByRole('button', { name: 'Map layers' }).click();
  const panel = page.getByRole('group', { name: 'Map layers' });
  await page.waitForTimeout(400);
  const p = (await panel.boundingBox())!;
  expect(p.y).toBeGreaterThanOrEqual(0);
  expect(p.y + p.height).toBeLessThanOrEqual(floor);
  await ctx.close();
});
