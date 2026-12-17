import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

const local = (offsetH: number) => {
  const d = new Date(Date.now() + offsetH * 3600_000); const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

test('events "This week" chip hides later events and clears', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780, scheme: 'light' });
  const p = await ctx.newPage();
  await login(p, 'ananya.kulkarni2@college.edu');
  for (const [title, hrs] of [['Chipweek near', 24], ['Chipweek far', 24 * 20]] as const) {
    await p.goto('/events');
    await p.getByRole('button', { name: 'New event' }).click();
    const dlg = p.getByRole('dialog', { name: 'New event' });
    await dlg.getByLabel(/^Title/).fill(title);
    await dlg.getByLabel('Category').selectOption('cultural');
    await dlg.getByLabel(/^Starts/).fill(local(hrs));
    await dlg.getByLabel('Venue (optional)').fill('Seminar hall');
    await dlg.getByRole('button', { name: 'Post event' }).click();
    await expect(dlg).toBeHidden();
  }
  await p.goto('/events');
  await p.getByLabel('Search events').fill('Chipweek');
  await expect(p.getByRole('link', { name: /Chipweek far/ })).toBeVisible();
  await p.getByRole('button', { name: 'This week' }).click();
  await expect(p.getByRole('link', { name: /Chipweek near/ })).toBeVisible();
  await expect(p.getByRole('link', { name: /Chipweek far/ })).toHaveCount(0);
  await p.getByRole('button', { name: 'This week' }).click();
  await expect(p.getByRole('link', { name: /Chipweek far/ })).toBeVisible();
});

for (const path of ['/events', '/circles']) {
  test(`${path} "Has space" chip toggles and clears`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 780, scheme: 'light' });
    const p = await ctx.newPage();
    await login(p, 'aarav.joshi1@college.edu');
    await p.goto(path);
    const chip = p.getByRole('button', { name: 'Has space' });
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await p.getByRole('button', { name: /clear/i }).first().click();
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
  });
}

test('circles "Biggest first" orders by members', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780, scheme: 'light' });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.goto('/circles');
  await p.getByRole('button', { name: 'Biggest first' }).click();
  const counts = (await p.locator('main a[href^="/circles/"]').allInnerTexts()).map((t) => Number(/(\d+) member/.exec(t)?.[1] ?? 0));
  expect(counts.length).toBeGreaterThan(0);
  expect(counts).toEqual([...counts].sort((a, b) => b - a));
});

for (const [path, label] of [['/events', 'Search events'], ['/circles', 'Search circles'], ['/boards', 'Search boards'], ['/teamups', 'Search team-ups']] as const) {
  test(`${path} Escape clears the search box`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 780, scheme: 'light' });
    const p = await ctx.newPage();
    await login(p, 'aarav.joshi1@college.edu');
    await p.goto(path);
    const box = p.getByLabel(label);
    await box.fill('zzz');
    await box.press('Escape');
    await expect(box).toHaveValue('');
  });
}

test('events announce the result count', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780, scheme: 'light' });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.goto('/events');
  await p.getByLabel('Search events').fill('zzzqq');
  await expect(p.getByTestId('result-count')).toHaveText('0 results');
});

test('circles announce the result count', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780, scheme: 'light' });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.goto('/circles');
  await p.getByLabel('Search circles').fill('zzzqq');
  await expect(p.getByTestId('result-count')).toHaveText('0 results');
});
