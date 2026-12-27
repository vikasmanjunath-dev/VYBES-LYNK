import { expect, test } from '@playwright/test';
import { login, newCtx, parkApp } from './helpers';

/** On a phone, the keyboard stays up only while the message box keeps focus: tapping Send must not take it. */
test('the message box keeps focus after Send, in a chat and in a group chat', async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await newCtx(browser, { width: 390, height: 780 });
  const page = await ctx.newPage();
  await login(page);
  await parkApp(page);
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
    const id = (e: string) => db.users.find((u: { email: string }) => u.email === e).id;
    const at = new Date().toISOString();
    db.connections.push({ id: crypto.randomUUID(), requester_id: id('ananya.kulkarni2@college.edu'), receiver_id: id('aarav.joshi1@college.edu'), status: 'accepted', created_at: at, updated_at: at });
    localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
  });
  await page.goto('/dashboard');
  await page.locator('main a[href^="/chat/"]').first().click();
  const box = page.locator('#chat-input');
  await box.fill('first');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(box).toHaveValue('');
  await expect(box).toBeFocused();

  await page.goto('/circles');
  await page.getByRole('button', { name: 'New circle' }).click();
  const dlg = page.getByRole('dialog');
  await dlg.getByLabel('Name').fill('Keyboard club');
  await dlg.getByLabel('What is it about?').fill('Checking that typing carries on');
  await dlg.getByRole('button', { name: 'Create circle' }).click();
  const group = page.getByLabel('Message', { exact: true });
  await group.fill('second');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(group).toHaveValue('');
  await expect(group).toBeFocused();
  await ctx.close();
});
