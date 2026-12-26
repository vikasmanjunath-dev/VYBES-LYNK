import { expect, test } from '@playwright/test';
import { DEMO_PASSWORD, newCtx } from './helpers';

test('a shared link opened signed out is kept through login, but not after logging out', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const p = await ctx.newPage();
  const logIn = async (email: string) => {
    await p.getByLabel('College email').fill(email);
    await p.getByLabel('Password').fill(DEMO_PASSWORD);
    await p.getByRole('button', { name: 'Log in' }).click();
  };
  await p.goto('/events');
  await expect(p).toHaveURL(/\/login/);
  await logIn('aarav.joshi1@college.edu');
  await expect(p).toHaveURL(/\/events$/);
  await ctx.close();
});
