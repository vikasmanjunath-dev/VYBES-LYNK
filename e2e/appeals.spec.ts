import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { login, newCtx, parkApp, SCHEMES } from './helpers';

for (const scheme of SCHEMES) {
  test(`appeals: a suspended student appeals and a moderator lifts the restriction (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 390, height: 844, scheme });
    const student = await ctx.newPage();
    await login(student, 'aarav.joshi1@college.edu');
    await parkApp(student);
    await student.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
      const id = db.users.find((u: { email: string }) => u.email.startsWith('aarav')).id;
      db.sanctions[id] = { status: 'suspended', until: null, note: 'spam' };
      localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    });
    await student.goto('/dashboard');
    await student.getByLabel('Think this is a mistake? Tell a moderator').fill('It was one message sent twice by mistake.');
    await student.getByRole('button', { name: 'Send appeal' }).click();
    await expect(student.getByTestId('appeal-pending')).toBeVisible();
    await audit(student, `appeal pending ${scheme}`);

    const mod = await ctx.newPage();
    await login(mod, 'admin@college.edu');
    await mod.goto('/admin');
    await mod.getByRole('radio', { name: 'Appeals' }).or(mod.getByRole('button', { name: 'Appeals' })).or(mod.getByRole('tab', { name: 'Appeals' })).click();
    const card = mod.getByTestId('appeals').getByRole('listitem').filter({ hasText: 'sent twice by mistake' });
    await audit(mod, `appeals queue ${scheme}`);
    await card.getByRole('button', { name: 'Lift restriction' }).click();
    await expect(mod.getByText('Restriction lifted')).toBeVisible();

    await student.reload();
    await expect(student.getByTestId('appeal-pending')).toHaveCount(0);
    await expect(student.getByRole('link', { name: 'Find' }).first()).toBeVisible();
    await ctx.close();
  });
}
