import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

/** A full or blocked browser store (private windows, cheap phones): settings and drafts may be forgotten, nothing may break. */
test('the app works when nothing can be saved on the device', async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await login(page);
  // from here on every write fails (the demo backend keeps its own copy in memory)
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  for (const name of ['Find', 'Profile', 'Map', 'Dashboard'] as const) {
    await page.getByRole('link', { name }).first().click();
    await expect(page).toHaveURL(new RegExp('/' + name.toLowerCase()));
    await expect(page.locator('#main')).not.toContainText('Something went wrong');
  }
  await page.getByRole('link', { name: 'Find' }).first().click();
  await page.getByRole('searchbox', { name: 'Search by name or USN' }).fill('Diya');
  await expect(page.getByTestId('result-count')).toContainText('1 person');
  expect(errors).toEqual([]);
  await ctx.close();
});
