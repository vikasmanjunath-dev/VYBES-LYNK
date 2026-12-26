import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { newCtx, SCHEMES } from './helpers';

for (const scheme of SCHEMES) {
  test(`no USN yet: a first-year joins without one and adds it from Profile (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 780, scheme });
    const p = await ctx.newPage();
    await p.goto('/signup');
    await p.getByLabel('Full name').fill('Nila Fresher');
    await p.getByLabel('College email').fill(`nila.${scheme}@college.edu`);
    await p.getByTestId('no-usn').check();
    await expect(p.getByLabel('USN', { exact: true })).toBeDisabled();
    await p.getByLabel('Branch').selectOption('CSE');
    await p.getByLabel('Course').selectOption('B.E.');
    await p.getByLabel('Year', { exact: true }).selectOption('1');
    await p.getByLabel('Age').fill('18');
    await p.getByLabel('Password').fill('Passw0rd!');
    await p.getByTestId('terms-hit').click();
    await p.locator('button[type=submit]').click();
    await expect(p).not.toHaveURL(/\/signup/);
    await p.goto('/profile');
    const form = p.getByRole('form', { name: 'Add your USN' });
    await expect(form).toBeVisible();
    await audit(p, `add usn prompt ${scheme}`);
    await form.getByLabel('USN', { exact: true }).fill('nope');
    await form.getByRole('button').click();
    await expect(form.getByLabel('USN', { exact: true })).toHaveAttribute('aria-invalid', 'true');
    await form.getByLabel('USN', { exact: true }).fill('1dt26cs990');
    await form.getByRole('button').click();
    await expect(p.getByText('USN saved')).toBeVisible();
    await expect(form).toHaveCount(0);
    await ctx.close();
  });
}
