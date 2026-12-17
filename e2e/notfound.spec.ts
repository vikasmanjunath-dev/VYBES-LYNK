import { test, expect } from '@playwright/test';

test('an unknown address says so and offers a way home', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await page.getByRole('link', { name: 'Go to home' }).click();
  await expect(page).not.toHaveURL(/no-such-page/);
});
