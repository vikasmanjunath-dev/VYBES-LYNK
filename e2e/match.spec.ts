import { expect, test } from '@playwright/test';
import { DEMO_PASSWORD, newCtx } from './helpers';

test('vibe match: dashboard strip, For you tab with reasons, Not now, connect, and in-common on search', async ({ browser }) => {
  const context = await newCtx(browser, { width: 412, height: 915 });
  const page = await context.newPage();
  await page.goto('/login');
  await page.getByLabel('College email').fill('aarav.joshi1@college.edu');
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  // dashboard shows at most three suggestions, each with reasons
  await expect(page.getByTestId('suggestion-card').first()).toBeVisible();
  expect(await page.getByTestId('suggestion-card').count()).toBeLessThanOrEqual(3);
  await expect(page.getByRole('list', { name: 'Why you might click' }).first().getByRole('listitem').first()).toBeVisible();

  // For you tab: more of them, best first
  await page.getByRole('link', { name: 'See more' }).click();
  await expect(page).toHaveURL(/\/find\?tab=foryou/);
  await expect(page.getByRole('radio', { name: 'For you' })).toBeChecked();
  const cards = page.getByTestId('suggestion-card');
  // polled: the dashboard's three cards can still be on screen while the For you list loads
  await expect.poll(() => cards.count()).toBeGreaterThan(3);
  const firstName = (await cards.first().getAttribute('aria-label'))!.replace('Suggestion: ', '');

  // Not now removes it and it stays gone after a reload
  await cards.first().getByRole('button', { name: `Not now: ${firstName}` }).click();
  await expect(page.getByRole('article', { name: `Suggestion: ${firstName}` })).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('suggestion-card').first()).toBeVisible();
  await expect(page.getByRole('article', { name: `Suggestion: ${firstName}` })).toHaveCount(0);

  // connecting shows "Requested" right away; after a refresh the person is no longer suggested
  const second = page.getByTestId('suggestion-card').first();
  const secondName = (await second.getAttribute('aria-label'))!.replace('Suggestion: ', '');
  await second.getByRole('button', { name: /^Connect/ }).click();
  await expect(page.getByRole('article', { name: `Suggestion: ${secondName}` }).getByText('Requested')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('suggestion-card').first()).toBeVisible();
  await expect(page.getByRole('article', { name: `Suggestion: ${secondName}` })).toHaveCount(0);

  // search results say what you have in common
  await page.getByRole('radio', { name: 'Search' }).click();
  await expect(page.getByTestId('person-card').first()).toBeVisible();
  await expect(page.getByTestId('in-common').first()).toBeVisible();   // loads after the cards
  await context.close();
});
