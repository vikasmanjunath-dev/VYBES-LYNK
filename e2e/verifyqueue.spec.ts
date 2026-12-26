import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { login, newCtx, SCHEMES } from './helpers';

// The queue was only ever audited empty; with a request in it the controls must still pass axe and 44 px.
for (const scheme of SCHEMES) {
  test(`verification queue with a waiting request (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 780, scheme });
    const student = await ctx.newPage();
    await student.goto('/signup');
    await student.getByLabel('Full name').fill('Ravi Waiting');
    await student.getByLabel('College email').fill(`ravi.${scheme}@college.edu`);
    await student.getByLabel('USN', { exact: true }).fill(scheme === 'light' ? '1DT26CS981' : '1DT26CS982');
    await student.getByLabel('Branch').selectOption('CSE');
    await student.getByLabel('Course').selectOption('B.E.');
    await student.getByLabel('Year', { exact: true }).selectOption('2');
    await student.getByLabel('Age').fill('19');
    await student.getByLabel('Password').fill('Passw0rd!');
    await student.getByTestId('terms-hit').click();
    await student.locator('button[type=submit]').click();
    await expect(student).not.toHaveURL(/\/signup/);
    await student.goto('/profile');
    await student.getByRole('form', { name: /moderator/i }).locator('button[type=submit]').click();
    await expect(student.getByRole('button', { name: 'Withdraw request' })).toBeVisible();

    const mod = await ctx.newPage();
    await login(mod, 'admin@college.edu');
    await mod.goto('/admin');
    await mod.getByRole('radio', { name: 'Verify' }).or(mod.getByRole('button', { name: 'Verify', exact: true })).or(mod.getByRole('tab', { name: 'Verify' })).click();
    await expect(mod.getByRole('link', { name: 'Ravi Waiting' })).toBeVisible();
    await audit(mod, `verification queue ${scheme}`);
    await ctx.close();
  });
}
