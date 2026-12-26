import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { login, newCtx, SCHEMES } from './helpers';

for (const scheme of SCHEMES) {
  test(`calendar page renders cleanly (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 780, scheme });
    const p = await ctx.newPage();
    await login(p, 'aarav.joshi1@college.edu');
    await p.goto('/calendar');
    await expect(p.locator('main h1')).toHaveText('My calendar');
    await p.mouse.move(0, 0); await p.waitForTimeout(700);
    expect((await new AxeBuilder({ page: p }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await ctx.close();
  });
}

test('every calendar row says how I answered', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780, scheme: 'light' });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.goto('/events');
  await p.locator('a[href^="/events/"]').first().click();
  await p.getByRole('button', { name: 'Interested' }).click();
  await expect(p.getByText("You're going").or(p.getByRole('button', { name: /Remove/ })).first()).toBeVisible();
  await p.goto('/calendar');
  await expect(p.locator('main h1')).toHaveText('My calendar');
  const rows = p.getByTestId('calendar').locator('li');
  await expect(rows.first()).toBeVisible();   // count() does not wait for the list to load
  const n = await rows.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) await expect(rows.nth(i)).toContainText(/Going|Interested|Waitlist/);
  await ctx.close();
});
