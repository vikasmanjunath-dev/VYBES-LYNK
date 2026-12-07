import { expect, test } from '@playwright/test';
import { DEMO_PASSWORD, newCtx } from './helpers';

async function login(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('College email').fill(email);
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test('circles: create, join, manage, report, and a moderator hides it', async ({ browser }) => {
  const context = await newCtx(browser, { width: 412, height: 915 });

  // owner creates a circle with a meet-up
  const a = await context.newPage();
  await login(a, 'ananya.kulkarni2@college.edu');
  await a.getByRole('link', { name: 'Circles' }).first().click();
  await expect(a).toHaveURL(/\/circles$/);
  await a.getByRole('button', { name: 'New circle' }).click();
  const dlg = a.getByRole('dialog', { name: 'New circle' });
  await expect(dlg.getByRole('button', { name: 'Create circle' })).toBeDisabled();
  await dlg.getByLabel(/^Name/).fill('Midnight Chess');
  await dlg.getByLabel('Topic').selectOption('social');
  await dlg.getByLabel('What is it about?').fill('Blitz games after lectures.');
  await dlg.getByRole('button', { name: 'Create circle' }).click();
  await expect(a).toHaveURL(/\/circles\/.+/);
  await expect(a.getByRole('heading', { level: 1 })).toContainText('Midnight Chess');
  await expect(a.getByTestId('circle-members')).toContainText('Owner');
  await a.getByRole('button', { name: 'Edit' }).click();
  await a.getByRole('dialog', { name: 'Edit circle' }).getByLabel('Where / what to bring').fill('Canteen, bring a board');
  await a.getByRole('dialog', { name: 'Edit circle' }).getByRole('button', { name: 'Save' }).click();
  await expect(a.getByText('Circle updated')).toBeVisible();
  const url = a.url();

  // another student finds it, cannot see members until joining, then joins
  const b = await context.newPage();
  await login(b, 'aarav.joshi1@college.edu');
  await b.goto('/circles');
  await b.getByLabel('Search circles').fill('Midnight');
  await expect(b.getByTestId('circle-card')).toHaveCount(1);
  await b.getByTestId('circle-card').getByRole('link', { name: 'Midnight Chess' }).click();
  await expect(b.getByText(/Member lists are only visible to members/)).toBeVisible();
  await expect(b.getByTestId('circle-members')).toHaveCount(0);
  await b.getByRole('button', { name: 'Join circle' }).click();
  await expect(b.getByTestId('circle-members').getByRole('listitem')).toHaveCount(2);
  await expect(b.getByRole('button', { name: 'Leave' })).toBeVisible();

  // owner makes the member a moderator
  await a.goto(url);
  await a.getByRole('button', { name: /^Manage / }).click();
  await a.getByRole('menuitem', { name: 'Make moderator' }).click();
  await expect(a.getByTestId('circle-members')).toContainText('Moderator');

  // member reports the circle
  await b.getByRole('button', { name: 'More actions for Midnight Chess' }).click();
  await b.getByRole('menuitem', { name: 'Report this circle' }).click();
  const rep = b.getByRole('dialog', { name: 'Report this circle' });
  await expect(rep.getByRole('button', { name: 'Send report' })).toBeDisabled();
  await rep.getByLabel('What is wrong?').fill('Looks like a spam group');
  await rep.getByRole('button', { name: 'Send report' }).click();
  await expect(b.getByText('Report sent')).toBeVisible();

  // moderator hides it; it disappears for everyone
  const mod = await context.newPage();
  await login(mod, 'admin@college.edu');
  await mod.goto('/admin');
  await mod.getByRole('radio', { name: 'Circles' }).click();
  await expect(mod.getByTestId('circle-reports')).toContainText('Midnight Chess');
  await mod.getByRole('button', { name: 'Hide circle Midnight Chess' }).click();
  await mod.getByRole('dialog').getByRole('button', { name: 'Hide circle' }).click();
  await expect(mod.getByText('No open circle reports.')).toBeVisible();
  await b.goto(url);
  await expect(b.getByText("This circle isn't available")).toBeVisible();

  await context.close();
});
