import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { DEMO_PASSWORD, newCtx } from './helpers';

async function login(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('College email').fill(email);
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test('club announcements: owner posts and pins, member reads, bad text is refused', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const owner = await ctx.newPage();
  await login(owner, 'vihaan.menon3@college.edu');
  await owner.goto('/circles');
  await owner.getByRole('button', { name: 'New circle' }).click();
  const cd = owner.getByRole('dialog', { name: 'New circle' });
  await cd.getByLabel(/^Name/).fill('Notice Board Club');
  await cd.getByLabel('Topic').selectOption('tech');
  await cd.getByLabel('What is it about?').fill('Club notices for everyone.');
  await cd.getByRole('button', { name: 'Create circle' }).click();
  await expect(owner).toHaveURL(/\/circles\/.+/);
  const url = owner.url();
  // not official yet: no announcements section
  await expect(owner.getByTestId('announcements')).toHaveCount(0);

  const mod = await ctx.newPage();
  await login(mod, 'admin@college.edu');
  await mod.goto(url);
  await mod.getByRole('button', { name: /^More actions for/ }).click();
  await mod.getByRole('menuitem', { name: 'Mark as official club' }).click();
  await expect(mod.getByTestId('official-badge').first()).toBeVisible();

  await owner.goto(url);
  const box = owner.getByLabel('New announcement');
  await box.fill('Visit www.example.com now');
  await owner.getByRole('button', { name: 'Post' }).click();
  await expect(owner.getByText(/phone numbers|links|contact/i).first()).toBeVisible();
  await box.fill('Build night moved to Friday 6 pm in Lab 3.');
  await owner.getByRole('button', { name: 'Pin to top' }).click();
  await owner.getByRole('button', { name: 'Post' }).click();
  await expect(owner.getByTestId('announcement').first()).toContainText('Build night moved to Friday');
  await expect(owner.getByTestId('announcement').first()).toContainText('Pinned');

  // a member sees it but cannot post
  const member = await ctx.newPage();
  await login(member, 'diya.rao4@college.edu');
  await member.goto(url);
  await member.getByRole('button', { name: 'Join circle' }).click();
  await expect(member.getByTestId('announcement').first()).toContainText('Build night moved to Friday');
  await expect(member.getByLabel('New announcement')).toHaveCount(0);
  expect(await member.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await member.mouse.move(0, 0); await member.waitForTimeout(700);
  const axe = await new AxeBuilder({ page: member }).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);

  // the dashboard shows it to members
  await member.goto('/dashboard');
  await expect(member.getByTestId('club-notices')).toContainText('Build night moved to Friday');
  // and it is listed once in Activity
  await member.getByRole('link', { name: /Activity/ }).click();
  const log = member.getByTestId('activity-list');
  await expect(log.getByText('Notice Board Club posted a notice')).toHaveCount(1);
  await member.mouse.move(0, 0); await member.waitForTimeout(700);   // route transition
  expect((await new AxeBuilder({ page: member }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await member.goBack();
  await member.getByTestId('club-notices').getByRole('link').first().click();
  await expect(member).toHaveURL(url);

  // owner deletes it
  await owner.getByRole('button', { name: /^Delete announcement/ }).click();
  await expect(owner.getByTestId('announcement')).toHaveCount(0);
});
