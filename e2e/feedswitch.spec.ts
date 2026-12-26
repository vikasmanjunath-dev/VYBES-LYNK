import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('with the feed switched off there is no Feed tab and /feed goes to Circles', async ({ page }) => {
  await login(page);
  await page.evaluate(() => localStorage.setItem('vl-demo-feed', 'off'));
  await page.goto('/feed');
  await expect(page).toHaveURL(/\/circles$/);
  await expect(page.getByRole('radiogroup').first().getByRole('radio')).toHaveCount(5);
});

test('the moderator area says whether the feed is on', async ({ page }) => {
  await login(page, 'admin@college.edu');
  await page.evaluate(() => localStorage.setItem('vl-demo-feed', 'off'));
  await page.goto('/admin');
  await page.getByRole('radiogroup', { name: 'What to review' }).getByRole('radio', { name: 'Feed', exact: true }).click();
  await expect(page.getByTestId('feed-state')).toContainText('The feed is off');
});
