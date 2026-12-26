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
const serious = async (p: Page) => (await new AxeBuilder({ page: p }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);

test('a student reports two chat photos; the second joins the open report and the moderator sees both', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const p = await ctx.newPage();
  await p.goto('/login');
  await signIn(p, 'aarav.joshi1@college.edu');
  const ids = await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
    const id = (email: string) => db.users.find((u: { email: string }) => u.email === email).id as string;
    const a = id('aarav.joshi1@college.edu'), b = id('ananya.kulkarni2@college.edu');
    db.connections = db.connections.filter((c: { requester_id: string; receiver_id: string }) => ![c.requester_id, c.receiver_id].every((x) => x === a || x === b));
    db.connections.push({ id: 'e2e-photo', requester_id: a, receiver_id: b, status: 'accepted', created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    // drop the app's cached copy in the same tick, so no later save can overwrite this (a reload raced with it)
    dispatchEvent(new StorageEvent('storage', { key: 'vl-demo-db-v2' }));
    return { a, b };
  });

  await go(p, `/chat/${ids.b}`);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGN48fIhVsQwtCQAaHWsgeR/k14AAAAASUVORK5CYII=', 'base64');
  for (const sent of [1, 2]) {
    await p.getByTestId('photo-input').setInputFiles({ name: `tiny${sent}.png`, mimeType: 'image/png', buffer: png });
    await p.getByRole('dialog', { name: 'Send this photo?' }).getByRole('button', { name: 'Send' }).click();
    await expect(p.getByRole('img', { name: 'Photo in chat' })).toHaveCount(sent);
  }
  await signOut(p);

  await signIn(p, 'ananya.kulkarni2@college.edu');
  await go(p, `/chat/${ids.a}`);
  await expect(p.getByRole('img', { name: 'Photo in chat' })).toHaveCount(2);
  expect(await serious(p)).toEqual([]);
  // the photo and the message actions are two separate controls, and both work from the keyboard
  await p.getByRole('button', { name: 'Open photo' }).first().press('Enter');
  await expect(p.getByRole('img', { name: 'Photo in chat, full size' })).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(p.getByRole('img', { name: 'Photo in chat, full size' })).toBeHidden();
  for (const i of [0, 1]) {
    await p.getByRole('button', { name: /Show reactions/ }).nth(i).click();
    await p.getByRole('button', { name: 'Report this message' }).click();
    await p.getByRole('dialog', { name: 'Report this message' }).getByRole('button', { name: /report|send/i }).last().click();
    await expect(p.getByText('Report sent')).toHaveCount(i + 1);
    await expect(p.getByRole('dialog')).toHaveCount(0);
  }
  await signOut(p);

  await signIn(p, 'admin@college.edu');
  await go(p, '/admin');
  // one report, not two, and it carries both photos and the words sent with the second
  await expect(p.getByTestId('reports').getByRole('listitem')).toHaveCount(1);
  await expect(p.getByText(/^Photo: /)).toBeVisible();
  await p.getByRole('button', { name: 'Show 2 reported photos' }).click();
  for (const n of [1, 2]) await expect(p.getByRole('img', { name: `Reported chat photo ${n} of 2` })).toBeVisible();
  expect(await serious(p)).toEqual([]);
  expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await ctx.close();
});
