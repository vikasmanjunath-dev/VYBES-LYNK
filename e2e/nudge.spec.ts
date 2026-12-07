import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('profile nudge points at the next step, passes axe, and stays hidden once dismissed', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  const card = p.getByTestId('profile-nudge');
  await expect(card).toBeVisible();
  await expect(card.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /^(0|25|50|75)$/);
  await p.mouse.move(0, 0); await p.waitForTimeout(700);
  const axe = await new AxeBuilder({ page: p }).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await card.getByRole('link').click();
  await expect(p).toHaveURL(/\/profile/);
  await p.goBack();
  await card.getByRole('button', { name: 'Hide this card' }).click();
  await expect(card).toHaveCount(0);
  await p.reload();
  await expect(p.getByTestId('profile-nudge')).toHaveCount(0);
  await ctx.close();
});
