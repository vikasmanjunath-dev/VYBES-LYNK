import { expect, test, type Locator, type Page } from '@playwright/test';
import { login, parkApp } from './helpers';

// Failures come from the test-only switch in lib/api/e2eFaults.ts (builds with VITE_E2E_FAULTS=true only).
const fail = (p: Page, names: string) => p.evaluate((v) => sessionStorage.setItem('vl-e2e-fail', v), names);
async function retry(p: Page, scope: Locator) {
  await expect(scope.getByRole('alert').first()).toBeVisible();
  // offline and back: the screen reloads by itself, fails again, and Try again must still work
  await p.context().setOffline(true);
  await p.context().setOffline(false);
  await expect(scope.getByRole('alert').first()).toBeVisible();
  await fail(p, '');
  await scope.getByRole('button', { name: 'Try again' }).first().click();
  await expect(scope.getByRole('alert')).toHaveCount(0);
}

test.beforeEach(async ({ page }) => { await login(page); });

/** Make one of Aarav's circles official (announcements show only to members of official clubs) and open it. */
async function openOfficialCircle(p: Page) {
  await p.goto('/circles');
  await parkApp(p);
  const id = await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
    const me = db.users.find((u: { email: string }) => u.email === 'aarav.joshi1@college.edu').id;
    const mine = db.circleMembers.find((m: { user_id: string }) => m.user_id === me).circle_id;
    db.circles.find((c: { id: string }) => c.id === mine).official = true;
    localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    return mine as string;
  });
  await p.goto(`/circles/${id}`);
  await expect(p.getByTestId('official-badge')).toBeVisible();
}

for (const call of ['clubs.announcements', 'clubs.official', 'clubs.events']) {
  test(`circle page: a failed ${call} load is shown and retry recovers`, async ({ page }) => {
    await openOfficialCircle(page);
    await fail(page, call);
    await page.reload();
    await retry(page, page.locator('main'));
  });
}

test('weekly digest: a failed request is shown and retry recovers', async ({ page }) => {
  await fail(page, 'teamups.list');
  await page.reload();
  await retry(page, page.getByTestId('weekly-digest'));
});

test('profile: a failed phone save keeps what was typed, and saving again works', async ({ page }) => {
  await page.goto('/profile');
  const phone = page.getByLabel(/^Phone/);
  await phone.fill('+91 98765 43210');
  await fail(page, 'profiles.updatePrivate');
  const save = phone.locator('xpath=ancestor::*[.//button][1]').getByRole('button', { name: 'Save' });
  await save.click();
  await expect(page.getByText(/something went wrong/i)).toBeVisible();
  await expect(phone).toHaveValue('+91 98765 43210');
  await fail(page, '');
  await save.click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('vl-demo-db-v2')!.includes('+91 98765 43210'))).toBe(true);
  await page.reload();
  await expect(phone).toHaveValue('+91 98765 43210');
});
