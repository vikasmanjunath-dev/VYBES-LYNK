import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { DEMO_PASSWORD, login, newCtx } from './helpers';

test('verification: ID photo to a moderator, who sees it, decides, and response stats update', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const s = await ctx.newPage();
  await s.goto('/signup');
  await s.getByLabel('Full name').fill('Ira Idcheck');
  await s.getByLabel('College email').fill('ira.idcheck@college.edu');
  await s.getByLabel('USN', { exact: true }).fill('1ms26cs902');
  await s.getByLabel('Branch').selectOption('CSE');
  await s.getByLabel('Course').selectOption('B.E.');
  await s.getByLabel('Year', { exact: true }).selectOption('1');
  await s.getByLabel('Age').fill('19');
  await s.getByLabel('Password').fill(DEMO_PASSWORD);
  await s.getByRole('checkbox', { name: /I agree|I am 18/ }).check();
  await s.getByRole('button', { name: 'Sign up' }).click();
  await expect(s).toHaveURL(/\/dashboard/);
  await s.goto('/profile');
  const axe = async (p: typeof s, label: string) => {
    await p.waitForTimeout(500);
    const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`), label).toEqual([]);
  };
  await axe(s, 'student verification');
  const card = s.getByTestId('id-card-card');
  await expect(card).toContainText('deleted the moment they decide');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGN48fIhVsQwtCQAaHWsgeR/k14AAAAASUVORK5CYII=', 'base64');
  await card.getByTestId('photo-input').setInputFiles({ name: 'id.png', mimeType: 'image/png', buffer: png });
  await s.getByRole('dialog', { name: 'Send this ID photo?' }).getByRole('button', { name: 'Send to moderators' }).click();
  await expect(s.getByText('A moderator is looking at it')).toBeVisible();
  await expect(s.getByText('Your ID photo is deleted the moment a moderator decides.')).toBeVisible();

  const m = await ctx.newPage();
  await login(m, 'admin@college.edu');
  await m.goto('/admin');
  await m.getByRole('radio', { name: 'Verify' }).click();
  await expect(m.getByTestId('verification-stats')).toContainText('Waiting');
  await axe(m, 'moderator queue');
  const req = m.getByRole('listitem', { name: 'Verification request from Ira Idcheck' });
  await req.getByRole('button', { name: 'Show ID photo' }).click();
  await expect(m.getByTestId('id-photo')).toBeVisible();
  await m.getByRole('dialog').getByRole('button', { name: /close/i }).first().click();
  await req.getByRole('button', { name: 'Verify', exact: true }).click();
  await expect(m.getByText('Verified').first()).toBeVisible();
  await expect(m.getByTestId('verification-stats')).toContainText('1 in 30 days');
  await ctx.close();
});
