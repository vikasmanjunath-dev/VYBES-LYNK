import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { login, newCtx, parkApp } from './helpers';

test('search a chat: only matching messages show, closing brings them back', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780 });
  const p = await ctx.newPage();
  await login(p);
  await parkApp(p);
  const other = await p.evaluate(() => {
    const me = sessionStorage.getItem('vl-demo-session')!;
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
    const them = db.users.map((u: { id?: string; profile?: { id: string } }) => u.id ?? u.profile!.id).find((id: string) => id !== me && !db.admins.includes(id));
    const at = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
    db.connections = db.connections.filter((c: { requester_id: string; receiver_id: string }) => ![c.requester_id, c.receiver_id].includes(me) || ![c.requester_id, c.receiver_id].includes(them));
    db.connections.push({ id: 'c-find', requester_id: me, receiver_id: them, status: 'accepted', created_at: at(60), updated_at: at(60) });
    ['canteen at one', 'library later', 'bring the notes'].forEach((body, i) => db.messages.push({ id: `m-find-${i}`, connection_id: 'c-find', sender_id: them, body, created_at: at(30 - i), read_at: at(1) }));
    localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    return them as string;
  });
  await p.goto(`/chat/${other}`);
  const list = p.getByTestId('messages');
  await expect(list).toContainText('library later');
  await p.getByRole('button', { name: 'Search this chat' }).click();
  await p.getByRole('searchbox', { name: 'Search this chat' }).fill('NOTES');
  await expect(p.getByRole('status').filter({ hasText: '1 found' })).toBeVisible();
  await expect(list).toContainText('bring the notes');
  await expect(list).not.toContainText('library later');
  await audit(p, 'chat search');
  await p.getByRole('searchbox', { name: 'Search this chat' }).press('Escape');
  await expect(p.getByRole('searchbox', { name: 'Search this chat' })).toHaveCount(0);
  await expect(list).toContainText('library later');
  await ctx.close();
});

test('search a circle chat', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780 });
  const p = await ctx.newPage();
  await login(p);
  await p.goto('/circles');
  await p.locator('main a[href^="/circles/"]').first().click();
  const join = p.getByRole('button', { name: /^Join/ });
  if (await join.isVisible().catch(() => false)) await join.click();
  const box = p.getByRole('textbox', { name: 'Message' });
  for (const text of ['seat by the window', 'bring snacks']) { await box.fill(text); await box.press('Enter'); await expect(p.getByTestId('group-messages')).toContainText(text); }
  await p.getByRole('button', { name: 'Search this chat' }).click();
  await p.getByRole('searchbox', { name: 'Search this chat' }).fill('snacks');
  await expect(p.getByTestId('group-messages')).not.toContainText('seat by the window');
  await expect(p.getByTestId('group-messages')).toContainText('bring snacks');
  await audit(p, 'circle chat search');
  await p.getByRole('searchbox', { name: 'Search this chat' }).press('Escape');
  await expect(p.getByTestId('group-messages')).toContainText('seat by the window');
  await ctx.close();
});
