import { expect, test } from '@playwright/test';
import { login, newCtx, parkApp } from './helpers';

test('dashboard marks a chat that has an unsent draft', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780, scheme: 'light' });
  const p = await ctx.newPage();
  await login(p);
  await parkApp(p);
  const other = await p.evaluate(() => {
    const me = sessionStorage.getItem('vl-demo-session')!;
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
    const them = db.users.map((u: { id?: string; profile?: { id: string } }) => u.id ?? u.profile!.id).find((id: string) => id !== me && !db.admins.includes(id));
    const at = new Date(Date.now() - 60_000).toISOString();
    db.connections = db.connections.filter((c: { requester_id: string; receiver_id: string }) => ![c.requester_id, c.receiver_id].includes(me) || ![c.requester_id, c.receiver_id].includes(them));
    db.connections.push({ id: 'c-draft', requester_id: me, receiver_id: them, status: 'accepted', created_at: at, updated_at: at });
    localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    return them as string;
  });
  await p.goto(`/chat/${other}`);
  await p.locator('#chat-input').fill('see you at the library');
  await p.goto('/dashboard');
  await expect(p.getByTestId('draft-mark')).toHaveText('Unsent draft');
  await p.goto(`/chat/${other}`);
  await p.locator('#chat-input').fill('');
  await p.goto('/dashboard');
  await expect(p.getByTestId('draft-mark')).toHaveCount(0);
});

test('circle card marks an unsent circle-chat draft', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780, scheme: 'light' });
  const p = await ctx.newPage();
  await login(p);
  await p.goto('/circles');
  await p.locator('main a[href^="/circles/"]').first().click();
  const join = p.getByRole('button', { name: /^Join/ });
  const box = p.getByRole('textbox', { name: 'Message' });
  await expect(join.or(box).first()).toBeVisible();
  if (await join.isVisible()) await join.click();
  const url = new URL(p.url()).pathname;
  await box.fill('half written');
  await p.goto('/circles');
  await expect(p.locator('main article').filter({ has: p.locator(`a[href="${url}"]`) })).toContainText('Unsent draft');
});

test('event card marks an unsent event-chat draft', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780, scheme: 'light' });
  const p = await ctx.newPage();
  await login(p);
  await p.goto('/events');
  await p.locator('main a[href^="/events/"]').first().click();
  const url = new URL(p.url()).pathname;
  const box = p.getByRole('textbox', { name: 'Message' });
  const going = p.getByRole('button', { name: 'Going', exact: true });
  await expect(going.or(box).first()).toBeVisible();
  if (!(await box.isVisible())) await going.click();
  await box.fill('half written');
  await p.goto('/events');
  await expect(p.locator('main article').filter({ has: p.locator(`a[href="${url}"]`) })).toContainText('Unsent draft');
});
