import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('feedback: student sends a note from Profile, moderator reads and closes it', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const a = await ctx.newPage();
  await login(a, 'aarav.joshi1@college.edu');
  await a.goto('/map');
  await a.goto('/profile');
  const form = a.getByTestId('feedback-form');
  await form.scrollIntoViewIfNeeded();
  await expect(form.getByRole('button', { name: 'Send' })).toBeDisabled();
  await form.getByLabel('Your note').fill('The Go live button is hard to find');
  await a.mouse.move(0, 0); await a.waitForTimeout(700);
  const axe = await new AxeBuilder({ page: a }).include('[data-testid="feedback-form"]').analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await form.getByRole('button', { name: 'Send' }).click();
  await expect(a.getByText('Thanks, the team will read it')).toBeVisible();
  await expect(form.getByLabel('Your note')).toHaveValue('');

  const mod = await ctx.newPage();
  await login(mod, 'admin@college.edu');
  await mod.goto('/admin');
  await mod.getByRole('radio', { name: 'Feedback' }).click();
  const item = mod.getByTestId('feedback-inbox').getByRole('listitem').filter({ hasText: 'The Go live button is hard to find' });
  await expect(item).toBeVisible();
  await item.getByRole('button', { name: 'Done' }).click();
  await expect(mod.getByText('No feedback in this list.')).toBeVisible();
  await ctx.close();
});
