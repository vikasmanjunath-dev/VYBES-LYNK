import { expect, test } from '@playwright/test';
import { DEMO_PASSWORD, newCtx } from './helpers';

test('map: busy areas panel adds up to the active count; area counts toggle draws labels', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const a = await ctx.newPage();
  await a.goto('/login');
  await a.getByLabel('College email').fill('ananya.kulkarni2@college.edu');
  await a.getByLabel('Password').fill(DEMO_PASSWORD);
  await a.getByRole('button', { name: 'Log in' }).click();
  await expect(a).toHaveURL(/\/dashboard/);
  await a.getByRole('link', { name: 'Map' }).first().click();
  await expect(a.getByTestId('map-count')).toContainText(/[1-9]\d* active/);   // people load after the map
  const shown = Number((await a.getByTestId('map-count').innerText()).match(/\d+/)![0]);
  expect(shown).toBeGreaterThan(0);

  await a.getByRole('button', { name: 'Map layers' }).click();
  await a.getByRole('switch', { name: 'Area counts on map' }).click();
  await expect(a.getByTestId('zone-label').first()).toBeVisible();
  await a.getByRole('button', { name: /^Busy areas/ }).click();
  const panel = a.getByTestId('busy-areas');
  await expect(panel).toBeVisible();
  await expect(a.getByTestId('busy-total')).toContainText(`${shown} people live`);
  const nums = await panel.getByTestId('busy-count').allInnerTexts();
  const other = await panel.getByTestId('busy-other').allInnerTexts();
  expect(nums.reduce((n, t) => n + Number(t), 0) + other.reduce((n, t) => n + Number(t), 0)).toBe(shown);
  // busiest first
  const counts = nums.map(Number);
  expect(counts).toEqual([...counts].sort((x, y) => y - x));
  await panel.getByTestId('busy-area').first().click();
  await expect(panel).toHaveCount(0);
  await ctx.close();
});
