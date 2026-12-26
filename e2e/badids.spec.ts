import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('a wrong or stale link to one thing shows a calm screen, not an error', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const p = await ctx.newPage();
  const errors: string[] = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await login(p, 'aarav.joshi1@college.edu');
  for (const route of ['/circles/nope', '/events/nope', '/teamups/nope', '/u/nope', '/chat/nope', '/no-such-page']) {
    await p.goto(route);
    await expect(p.getByRole('main').getByRole('heading').first(), route).toBeVisible();
    await expect(p.getByRole('status', { name: 'Loading' }), route).toHaveCount(0);
    await expect(p.getByText('Something went wrong'), route).toHaveCount(0);
  }
  expect(errors).toEqual([]);
  await ctx.close();
});
