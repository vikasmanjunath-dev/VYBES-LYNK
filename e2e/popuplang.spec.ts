import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('pop-ups follow the app language: posting a team-up in Hindi', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844, scheme: 'light' });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.evaluate(() => localStorage.setItem('vl-lang', 'hi'));
  await p.goto('/teamups');
  await p.getByRole('button', { name: 'नई पोस्ट' }).or(p.getByRole('button', { name: /पोस्ट/ })).first().click();
  const d = p.getByRole('dialog');
  await d.locator('input').first().fill('Hindi pop-up check');
  await d.locator('button[type="submit"]').click();
  await expect(p).toHaveURL(/\/teamups\/.+/);
  await expect(p.getByText('जवाब आपको पोस्ट पर दिखेंगे।')).toBeVisible();
  await ctx.close();
});
