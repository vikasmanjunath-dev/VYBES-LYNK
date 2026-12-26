import { expect, test, type Page } from '@playwright/test';
import { DEMO_PASSWORD, keyboardDialog, newCtx } from './helpers';

/** Moves inside the app without a reload, as in the other chat specs. */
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

test('T-227: direct chat report dialogs work by keyboard alone', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const p = await ctx.newPage();
  await p.goto('/login');
  await signIn(p, 'aarav.joshi1@college.edu');
  const ids = await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
    const id = (email: string) => db.users.find((u: { email: string }) => u.email === email).id as string;
    const a = id('aarav.joshi1@college.edu'), b = id('ananya.kulkarni2@college.edu');
    db.connections = db.connections.filter((c: { requester_id: string; receiver_id: string }) => ![c.requester_id, c.receiver_id].every((x) => x === a || x === b));
    db.connections.push({ id: 'e2e-keys', requester_id: a, receiver_id: b, status: 'accepted', created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    dispatchEvent(new StorageEvent('storage', { key: 'vl-demo-db-v2' }));
    return { a, b };
  });
  await go(p, `/chat/${ids.b}`);
  await p.getByRole('textbox', { name: /Message/ }).fill('hello there');
  await p.keyboard.press('Enter');
  await expect(p.getByText('hello there')).toBeVisible();
  await signOut(p);
  await signIn(p, 'ananya.kulkarni2@college.edu');
  await go(p, `/chat/${ids.a}`);
  const bubble = p.getByRole('button', { name: /hello there/ });
  await bubble.focus();
  await p.keyboard.press('Enter');
  // the flag button disappears with the action bar, so focus goes back to the message
  await keyboardDialog(p, p.getByRole('button', { name: 'Report this message' }), bubble);
  // the person report, opened from the profile the chat header links to
  await go(p, `/u/${ids.a}`);
  const more = p.getByRole('button', { name: /^More actions/ });
  await more.focus();
  await p.keyboard.press('Enter');
  await keyboardDialog(p, p.getByRole('menuitem', { name: /^Report/ }), more);
  await ctx.close();
});

test('T-227: the group chat report dialog works by keyboard alone', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const p = await ctx.newPage();
  await p.goto('/login');
  await signIn(p, 'ananya.kulkarni2@college.edu');
  await go(p, '/circles');
  await p.getByRole('button', { name: 'New circle' }).click();
  const dlg = p.getByRole('dialog', { name: 'New circle' });
  await dlg.getByLabel(/^Name/).fill('Keyboard Circle');
  await dlg.getByLabel('Topic').selectOption('social');
  await dlg.getByLabel('What is it about?').fill('Keys.');
  await dlg.getByRole('button', { name: 'Create circle' }).click();
  const chat = p.getByRole('region', { name: 'Circle chat' });
  await expect(chat).toBeVisible();
  const circle = new URL(p.url()).pathname;
  await chat.getByRole('textbox').fill('hello group');
  await p.keyboard.press('Enter');
  await expect(chat.getByText('hello group')).toBeVisible();
  await signOut(p);
  await signIn(p, 'aarav.joshi1@college.edu');
  await go(p, circle);
  await p.getByRole('button', { name: /^Join/ }).click();
  const bubble = p.getByRole('button', { name: /hello group/ });
  await bubble.focus();
  await p.keyboard.press('Enter');
  await keyboardDialog(p, p.getByRole('region', { name: 'Circle chat' }).getByRole('button', { name: 'Report', exact: true }), bubble);
  await ctx.close();
});
