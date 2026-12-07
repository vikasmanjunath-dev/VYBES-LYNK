import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('largest text size scales the app, sticks after reload and does not break layouts at 360px', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780 });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.goto('/profile');
  const base = await p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  await p.getByRole('radio', { name: 'Largest' }).click();
  expect(await p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))).toBeCloseTo(base * 1.25, 1);
  await p.reload();
  await expect(p.getByRole('radio', { name: 'Largest' })).toBeChecked();
  for (const path of ['/dashboard', '/find', '/circles', '/events', '/profile', '/search']) {
    await p.goto(path);
    await p.waitForTimeout(500);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, `${path} overflows by ${over}px`).toBeLessThanOrEqual(0);
  }
  await p.goto('/dashboard');
  await p.mouse.move(0, 0); await p.waitForTimeout(800);
  const axe = await new AxeBuilder({ page: p }).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await p.goto('/profile');
  await p.getByRole('radio', { name: 'Default' }).click();
  expect(await p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))).toBeCloseTo(base, 1);
  await ctx.close();
});

test('in-app reduce motion switch calms animations and sticks after reload', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780 });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.goto('/profile');
  const sw = p.getByRole('switch', { name: /Reduce motion/ });
  await expect(sw).not.toBeChecked();
  await sw.check();
  await expect(p.locator('html')).toHaveClass(/reduce-motion/);
  const dur = await p.evaluate(() => getComputedStyle(document.querySelector('main')!).transitionDuration);
  expect(dur === '0.15s' || dur === '0s').toBe(true);
  await p.reload();
  await expect(p.getByRole('switch', { name: /Reduce motion/ })).toBeChecked();
  await p.getByRole('switch', { name: /Reduce motion/ }).uncheck();
  await expect(p.locator('html')).not.toHaveClass(/reduce-motion/);
  await ctx.close();
});
