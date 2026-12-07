import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { goTab, login, newCtx } from './helpers';

test('activity: dashboard badge counts new entries, the page lists and clears them', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  const uid = await p.evaluate(() => sessionStorage.getItem('vl-demo-session') ?? '');
  expect(uid).not.toBe('');
  await p.evaluate((u) => {
    localStorage.setItem(`vl-activity:${u}`, JSON.stringify([
      { id: 'a1', kind: 'request', person_id: 'p1', name: 'Diya Rao', at: new Date().toISOString() },
      { id: 'a2', kind: 'message', person_id: 'p2', name: 'Vihaan Menon', at: new Date().toISOString() },
    ]));
    window.dispatchEvent(new Event('vl-activity-changed'));
  }, uid);
  await expect(p.getByTestId('activity-unseen')).toHaveText('2');
  await p.getByRole('link', { name: /Activity/ }).click();
  await expect(p).toHaveURL(/\/activity/);
  const list = p.getByTestId('activity-list');
  await expect(list.getByText('Diya Rao sent you a request')).toBeVisible();
  await expect(list.getByText('Vihaan Menon sent you a message')).toBeVisible();
  await p.getByText('Messages', { exact: true }).click();
  await expect(list.getByText('Diya Rao sent you a request')).toHaveCount(0);
  await expect(list.getByText('Vihaan Menon sent you a message')).toBeVisible();
  await p.mouse.move(0, 0); await p.waitForTimeout(700);
  expect((await new AxeBuilder({ page: p }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await goTab(p, 'Dashboard');
  await expect(p.getByTestId('activity-unseen')).toHaveCount(0);
  await p.goto('/activity');
  await p.getByRole('button', { name: 'Clear activity' }).click();
  await expect(p.getByText('Nothing yet')).toBeVisible();
  await ctx.close();
});
