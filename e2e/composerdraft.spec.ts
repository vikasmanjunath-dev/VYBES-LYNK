import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('half-written event and board post survive closing the dialog', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const p = await ctx.newPage();
  await login(p, 'aarav.joshi1@college.edu');
  for (const [path, button] of [['/events', 'New event'], ['/boards', /New post|Post something/]] as const) {
    await p.goto(path);
    await p.getByRole('button', { name: button }).first().click();
    const d = p.getByRole('dialog');
    await d.getByLabel(/^Title/).fill('Half written draft');
    await p.keyboard.press('Escape');
    await expect(d).toHaveCount(0);
    await p.reload();
    await p.getByRole('button', { name: button }).first().click();
    await expect(p.getByRole('dialog').getByLabel(/^Title/)).toHaveValue('Half written draft');
    await p.keyboard.press('Escape');
  }
  await ctx.close();
});
