import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { DEMO_PASSWORD, newCtx } from './helpers';

/** Moves inside the app without a reload: demo photos live in memory, as one browser tab holds them. */
const go = (p: Page, path: string) => p.evaluate((to) => { history.pushState({}, '', to); dispatchEvent(new PopStateEvent('popstate')); }, path);
async function signIn(p: Page, email: string) {
  await go(p, '/login');
  await p.getByLabel('College email').fill(email);
  await p.getByLabel('Password').fill(DEMO_PASSWORD);
  await p.getByRole('button', { name: 'Log in' }).click();
  await expect(p).toHaveURL(/\/dashboard/);
}
async function signOut(p: Page) {
  await go(p, '/profile');
  await p.getByRole('button', { name: 'Log out' }).click();
  await expect(p).not.toHaveURL(/\/profile/);
}
const serious = async (p: Page) => (await new AxeBuilder({ page: p }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.failureSummary}`);
const overflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('a photo reported in a group chat reaches the moderator with the report', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780, reducedMotion: true });
  const p = await ctx.newPage();
  await p.goto('/login');
  await signIn(p, 'ananya.kulkarni2@college.edu');
  await go(p, '/circles');
  await p.getByRole('button', { name: 'New circle' }).click();
  const dlg = p.getByRole('dialog', { name: 'New circle' });
  await dlg.getByLabel(/^Name/).fill('Report Photo Circle');
  await dlg.getByLabel('Topic').selectOption('social');
  await dlg.getByLabel('What is it about?').fill('Photos.');
  await dlg.getByRole('button', { name: 'Create circle' }).click();
  await expect(p.getByRole('region', { name: 'Circle chat' })).toBeVisible();
  const circle = new URL(p.url()).pathname;
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGN48fIhVsQwtCQAaHWsgeR/k14AAAAASUVORK5CYII=', 'base64');
  await p.getByTestId('photo-input').setInputFiles({ name: 'tiny.png', mimeType: 'image/png', buffer: png });
  await p.getByRole('dialog', { name: 'Send this photo?' }).getByRole('button', { name: 'Send' }).click();
  await expect(p.getByRole('img', { name: 'Photo in chat' })).toBeVisible();
  await signOut(p);

  await signIn(p, 'aarav.joshi1@college.edu');
  await go(p, circle);
  await p.getByRole('button', { name: /^Join/ }).click();
  await expect(p.getByRole('img', { name: 'Photo in chat' })).toBeVisible();
  expect(await serious(p)).toEqual([]);
  // a photo without a caption still gives its actions button a name that says what it does
  await p.getByRole('button', { name: /Message actions/ }).click();
  await p.getByRole('button', { name: 'Report', exact: true }).click();
  const report = p.getByRole('dialog', { name: 'Report this message' });
  await report.getByLabel('What is wrong?').fill('not okay to share');
  await report.getByRole('button', { name: 'Send report' }).click();
  await expect(p.getByText('Report sent')).toBeVisible();
  // a refused report keeps the dialog and the typed reason
  await p.getByRole('button', { name: /Message actions/ }).click();
  await p.getByRole('button', { name: 'Report', exact: true }).click();
  await report.getByLabel('What is wrong?').fill('sending it again');
  await report.getByRole('button', { name: 'Send report' }).click();
  await expect(p.getByText(/already/i)).toBeVisible();
  await expect(report.getByLabel('What is wrong?')).toHaveValue('sending it again');
  await report.getByRole('button', { name: 'Cancel' }).click();
  await signOut(p);

  await signIn(p, 'admin@college.edu');
  await go(p, '/admin');
  await expect(p.getByText(/\[group chat · circle\].*not okay to share/)).toBeVisible();
  await expect(p.getByRole('button', { name: 'Remove profile photo' })).toBeVisible();
  await p.getByRole('button', { name: 'Show reported photo' }).click();
  await expect(p.getByRole('img', { name: 'Reported chat photo' })).toBeVisible();
  const box = await p.getByRole('button', { name: 'Enlarge: Reported chat photo' }).boundingBox();
  expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44);
  await p.getByRole('button', { name: 'Enlarge: Reported chat photo' }).click();
  await expect(p.getByRole('img', { name: 'Reported chat photo, full size' })).toBeVisible();
  // let the dialog finish opening: a half-faded title is not what anyone reads
  await p.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
  await p.waitForTimeout(800);   // the dialog's own fade is driven by script, which getAnimations() does not list
  expect(await serious(p)).toEqual([]);
  expect(await overflow(p)).toBeLessThanOrEqual(0);
  await p.keyboard.press('Escape');
  await expect(p.getByRole('img', { name: 'Reported chat photo, full size' })).toBeHidden();
  await ctx.close();
});
