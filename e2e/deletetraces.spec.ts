import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('deleting the account removes drafts and recent searches from the device and keeps settings', async ({ browser }) => {
  const p = await (await newCtx(browser, { width: 390, height: 844 })).newPage();
  await login(p, 'vihaan.menon3@college.edu');
  await p.goto('/profile');
  await p.getByLabel('Short bio').fill('Half written');
  await p.evaluate(() => { localStorage.setItem('vl-recent:test', '["robotics"]'); localStorage.setItem('vl-textsize', 'large'); });
  await p.getByRole('button', { name: 'Delete my account' }).click();
  const dlg = p.getByRole('dialog', { name: 'Delete your account?' });
  await dlg.getByLabel('Type DELETE to confirm').fill('DELETE');
  await dlg.getByRole('button', { name: 'Delete everything' }).click();
  const left = () => p.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => k.startsWith('vl-ss:') || k.startsWith('vl-recent:')).length);
  await expect.poll(left).toBe(0);
  expect(await p.evaluate(() => localStorage.getItem('vl-textsize'))).toBe('large');
});
