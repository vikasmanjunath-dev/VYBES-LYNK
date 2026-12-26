import { expect, test } from '@playwright/test';
import { login, newCtx, sizes } from './helpers';

/**
 * A-01 touch-target audit. The effective size of a control is its own box, or the 44 px box that `.hit44` adds with ::after.
 * The two controls the audit flagged (profile "Remove interest", sign-up terms checkbox) must be >= 44 px; every other
 * visible interactive control must be >= 24 px (WCAG 2.5.8 minimum).
 *
 * A-02 (Group 3): the floor is now 44 px for EVERY visible interactive control (Apple HIG / WCAG 2.5.5 target size), with three exemptions:
 * inline links inside running text, controls that are visually hidden (sr-only), and the sign-up checkbox, whose 44 px wrapper is asserted below.
 */
test('A-01 / A-02: every interactive control is >= 44 px', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const page = await ctx.newPage();

  await page.goto('/signup');
  await page.getByTestId('terms-hit').scrollIntoViewIfNeeded();
  const box = (await page.getByTestId('terms-hit').boundingBox())!;
  expect(box.width, 'terms checkbox hit width').toBeGreaterThanOrEqual(44);
  expect(box.height, 'terms checkbox hit height').toBeGreaterThanOrEqual(44);
  // a tap in the padding around the 24 px box (outside the box itself) really toggles it
  await page.mouse.click(box.x + box.width / 2 + 18, box.y + box.height / 2 + 18);
  await expect(page.getByRole('checkbox', { name: /I agree|I am 18/ })).toBeChecked();
  const signup = (await sizes(page)).filter((s) => s.w < 44 || s.h < 44);
  expect(signup, 'sign-up controls under 44 px').toEqual([]);

  await login(page);
  for (const path of ['/dashboard', '/find', '/map', '/profile']) {
    await page.goto(path);
    await page.waitForTimeout(300);
    const small = (await sizes(page)).filter((s) => s.w < 44 || s.h < 44);
    expect(small, `${path}: controls under 44 px`).toEqual([]);
  }

  await page.goto('/profile');
  const remove = page.getByRole('button', { name: /^Remove / }).first();
  await expect(remove).toBeVisible();
  const eff = await remove.evaluate((el) => {
    const host = el.closest<HTMLElement>('.hit44');
    const r = el.getBoundingClientRect();
    if (!host) return { w: r.width, h: r.height };
    const a = getComputedStyle(host, '::after'); return { w: Math.max(r.width, parseFloat(a.width)), h: Math.max(r.height, parseFloat(a.height)) };
  });
  expect(eff.w, 'remove-interest hit width').toBeGreaterThanOrEqual(44);
  expect(eff.h, 'remove-interest hit height').toBeGreaterThanOrEqual(44);
  await ctx.close();
});
