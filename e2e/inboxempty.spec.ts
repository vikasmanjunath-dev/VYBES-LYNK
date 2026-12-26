import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { login, newCtx } from './helpers';

test('an empty inbox offers a way forward and passes the audit', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 768, height: 320, scheme: 'light' });   // short screen: the page scrolls
  const p = await ctx.newPage();
  await login(p);
  await p.goto('/inbox');
  const find = p.locator('#main a[href="/find"]');
  await expect(find).toBeVisible();
  await audit(p, 'empty inbox');
});

test('a brand-new student still finds a next step under the verify card', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const p = await ctx.newPage();
  await p.goto('/signup');
  await p.getByLabel('Full name').fill('Tara Testwell');
  await p.getByLabel('College email').fill('tara.testwell@college.edu');
  await p.getByLabel('USN', { exact: true }).fill('1ms26cs901');
  await p.getByLabel('Branch').selectOption('CSE');
  await p.getByLabel('Course').selectOption('B.E.');
  await p.getByLabel('Year', { exact: true }).selectOption('2');
  await p.getByLabel('Age').fill('19');
  await p.getByLabel('Password').fill('Secret123');
  await p.getByRole('checkbox', { name: /I agree|I am 18/ }).check();
  await p.getByRole('button', { name: 'Sign up' }).click();
  await expect(p).toHaveURL(/\/dashboard/);
  await p.goto('/inbox');
  await expect(p.locator('#main')).toContainText('Verify yourself');
  await expect(p.locator('#main a[href="/find"]')).toBeVisible();
  await audit(p, 'new student inbox');
});
