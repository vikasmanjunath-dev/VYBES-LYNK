import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('a create dialog stays usable at the largest text size on a small phone', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 320, height: 568, scheme: 'light' });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.evaluate(() => localStorage.setItem('vl-textsize', 'xlarge'));
  for (const [path, open] of [['/events', /post|new|create/i], ['/boards', /post|new|create|add/i], ['/circles', /post|new|create/i]] as const) {
    await p.goto(path);
    await p.locator('#main').getByRole('button', { name: open }).first().click();
    expect(await p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize)), 'largest text is on').toBeGreaterThan(19);
    const d = p.getByRole('dialog');
    await expect(d, path).toBeVisible();
    expect(await d.evaluate((n) => n.scrollWidth - n.clientWidth), `${path} dialog overflows sideways`).toBeLessThanOrEqual(0);
    await expect(d.getByRole('button', { name: 'Close' }), path).toBeInViewport();
    await d.getByRole('button').last().scrollIntoViewIfNeeded();
    await expect(d.getByRole('button').last(), path).toBeInViewport();
    await p.keyboard.press('Escape');
  }
  await ctx.close();
});
