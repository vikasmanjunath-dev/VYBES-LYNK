import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('profile: unsaved edits survive moving away, Discard restores, Save clears', async ({ browser }) => {
  const p = await (await newCtx(browser, { width: 390, height: 844 })).newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.goto('/profile');
  const bio = p.getByLabel('Short bio');
  await expect(bio).toBeVisible();
  const before = await bio.inputValue();
  await bio.fill('Half written bio');
  await p.getByRole('link', { name: 'Find' }).first().click();
  await p.goBack();
  await expect(bio).toHaveValue('Half written bio');
  await p.getByRole('button', { name: 'Discard' }).click();
  await expect(bio).toHaveValue(before);
  await bio.fill('Saved bio');
  await p.getByRole('button', { name: 'Save changes' }).click();
  await expect(p.getByText('Profile saved')).toBeVisible();
  await expect(p.getByRole('button', { name: 'Discard' })).toHaveCount(0);
  await expect.poll(() => p.evaluate(() => Object.keys(sessionStorage).filter((k) => k.includes('draft:profile')).length)).toBe(0);
});
