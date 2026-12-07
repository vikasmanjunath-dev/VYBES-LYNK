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

for (const scheme of ['light', 'dark'] as const) {
  test(`circle chat renders cleanly at 360px (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 780, scheme });
    const page = await ctx.newPage();
    await login(page, 'ananya.kulkarni2@college.edu');
    await page.goto('/circles');
    await page.getByRole('button', { name: 'New circle' }).click();
    const dlg = page.getByRole('dialog', { name: 'New circle' });
    await dlg.getByLabel(/^Name/).fill('Chat Test Circle');
    await dlg.getByLabel('Topic').selectOption('social');
    await dlg.getByLabel('What is it about?').fill('Testing the group chat.');
    await dlg.getByRole('button', { name: 'Create circle' }).click();
    await expect(page.getByRole('region', { name: 'Circle chat' })).toBeVisible();
    const box = page.getByLabel('Message');
    await box.fill('Hello everyone, this is a fairly long first message to check that wrapping works on a narrow phone screen.');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await box.fill('Short one');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('group-messages').locator('li')).toHaveCount(2);
    await page.getByRole('region', { name: 'Circle chat' }).scrollIntoViewIfNeeded();
    await page.getByTestId('group-messages').locator('li button').first().click();
    await expect(page.getByRole('button', { name: 'Delete' })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `/tmp/groupchat-${scheme}.png` });
    await ctx.close();
  });
}

test('send a photo in a circle chat and see it', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const page = await ctx.newPage();
  await login(page, 'ananya.kulkarni2@college.edu');
  await page.goto('/circles');
  await page.getByRole('button', { name: 'New circle' }).click();
  const dlg = page.getByRole('dialog', { name: 'New circle' });
  await dlg.getByLabel(/^Name/).fill('Photo Test Circle');
  await dlg.getByLabel('Topic').selectOption('social');
  await dlg.getByLabel('What is it about?').fill('Photos.');
  await dlg.getByRole('button', { name: 'Create circle' }).click();
  await expect(page.getByRole('region', { name: 'Circle chat' })).toBeVisible();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGN48fIhVsQwtCQAaHWsgeR/k14AAAAASUVORK5CYII=', 'base64');
  await page.getByTestId('photo-input').setInputFiles({ name: 'tiny.png', mimeType: 'image/png', buffer: png });
  const preview = page.getByRole('dialog', { name: 'Send this photo?' });
  await expect(preview.getByRole('img', { name: /Preview/ })).toBeVisible();
  await preview.getByLabel('Caption (optional)').fill('campus view');
  await preview.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByTestId('group-messages').getByRole('img', { name: 'Photo in chat' })).toBeVisible();
  await expect(page.getByTestId('group-messages')).toContainText('campus view');
  await ctx.close();
});

test('circle chat: unread line and jump to latest for a returning member', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780 });
  const owner = await ctx.newPage();
  await login(owner, 'ananya.kulkarni2@college.edu');
  await owner.goto('/circles');
  await owner.getByRole('button', { name: 'New circle' }).click();
  const dlg = owner.getByRole('dialog', { name: 'New circle' });
  await dlg.getByLabel(/^Name/).fill('Unread Circle');
  await dlg.getByLabel('Topic').selectOption('social');
  await dlg.getByLabel('What is it about?').fill('Testing the unread line.');
  await dlg.getByRole('button', { name: 'Create circle' }).click();
  await expect(owner).toHaveURL(/\/circles\/.+/);
  const member = await ctx.newPage();
  await login(member, 'diya.rao4@college.edu');
  await member.goto(owner.url());
  await member.getByRole('button', { name: 'Join circle' }).click();
  await expect(member.getByRole('region', { name: 'Circle chat' })).toBeVisible();
  expect((await member.getByRole('button', { name: 'Share link' }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await member.goto('/dashboard');
  for (let i = 1; i <= 12; i++) {
    await owner.getByLabel('Message').fill(`Update number ${i}`);
    await owner.keyboard.press('Enter');
    await expect(owner.getByTestId('group-messages')).toContainText(`Update number ${i}`);
  }
  await member.goto(owner.url());
  await expect(member.getByTestId('unread-divider')).toBeAttached();
  const jump = member.getByRole('button', { name: 'Jump to latest' });
  await jump.scrollIntoViewIfNeeded();
  expect((await jump.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await member.mouse.move(0, 0); await member.waitForTimeout(700);
  const axe = await new AxeBuilder({ page: member }).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  // a message that arrives while scrolled up is counted on the button
  await owner.getByLabel('Message').fill('One more thing');
  await owner.keyboard.press('Enter');
  await expect(member.getByTestId('jump-count')).toHaveText('1', { timeout: 20_000 });
  await jump.click();
  await expect(member.getByTestId('group-messages').locator('li').last()).toBeInViewport();
  await expect(jump).toHaveCount(0);
  await ctx.close();
});
