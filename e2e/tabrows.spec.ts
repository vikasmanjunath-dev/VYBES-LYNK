import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('moderator tabs do not overlap on a phone and the last one is reachable', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page, 'admin@college.edu');
  await page.goto('/admin');
  const group = page.getByRole('radiogroup', { name: 'What to review' });
  await expect(group.getByRole('radio')).toHaveCount(9);
  // every label fits inside its own segment
  const clipped = await group.getByRole('radio').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
  expect(clipped).toEqual([]);
  await group.getByRole('radio', { name: 'Feedback' }).click();
  await expect(group.getByRole('radio', { name: 'Feedback' })).toHaveAttribute('aria-checked', 'true');
});

test('Circles section tabs do not run into each other, in all three languages', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page);
  for (const lang of ['en', 'hi', 'kn']) {
    await page.evaluate((l) => localStorage.setItem('vl-lang', l), lang);
    await page.goto('/study');   // the last tab: it must be on screen when the page opens
    const row = page.getByRole('radiogroup').first();
    await expect(row.getByRole('radio')).toHaveCount(6);
    // a few px of tolerance: some fonts' Kannada conjuncts overhang their advance width, which clips nothing
    const clipped = await row.getByRole('radio').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 4).map((e) => e.textContent));
    expect(clipped, lang).toEqual([]);
    await expect(row.getByRole('radio').last()).toBeInViewport({ ratio: 0.95 });
  }
});
