import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { login, newCtx, parkApp } from './helpers';

test('a large circle offers a member search', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780 });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  await p.goto('/circles');
  await p.getByRole('button', { name: 'New circle' }).click();
  const d = p.getByRole('dialog', { name: 'New circle' });
  await d.getByLabel(/^Name/).fill('Big Circle');
  await d.getByLabel('Topic').selectOption('social');
  await d.getByLabel('What is it about?').fill('Many members.');
  await d.getByRole('button', { name: 'Create circle' }).click();
  await expect(p).toHaveURL(/\/circles\/.+/);
  await expect(p.getByTestId('circle-members').locator('li')).toHaveCount(1);
  await expect(p.getByRole('searchbox', { name: 'Find a member' })).toHaveCount(0);
  const back = p.url();
  await parkApp(p);
  await p.evaluate((url) => {
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
    const circle = url.split('/').pop();
    const me = sessionStorage.getItem('vl-demo-session');
    for (const u of db.users.filter((x: { id: string }) => x.id !== me && !db.admins.includes(x.id)).slice(0, 10))
      db.circleMembers.push({ circle_id: circle, user_id: u.id, role: 'member', joined_at: new Date().toISOString() });
    localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
  }, back);
  await p.goto(back);
  const box = p.getByRole('searchbox', { name: 'Find a member' });
  await expect(box).toBeVisible();
  expect((await box.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await box.fill('zzzz');
  await expect(p.getByText('No member matches')).toBeVisible();
  await box.fill('Aarav');
  await expect(p.getByTestId('circle-members').locator('li')).toHaveCount(1);
  await p.mouse.move(0, 0); await p.waitForTimeout(700);
  expect((await new AxeBuilder({ page: p }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await ctx.close();
});
