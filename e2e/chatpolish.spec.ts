import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { login, newCtx, SCHEMES, parkApp } from './helpers';

for (const scheme of SCHEMES) {
  test(`chat polish (${scheme}): unread line on open, jump to latest, nothing new on return`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 740, scheme });
    const p = await ctx.newPage();
    await login(p, 'aarav.joshi1@college.edu');
    await parkApp(p);
    const other = await p.evaluate(() => {
      const me = sessionStorage.getItem('vl-demo-session')!;
      const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
      const them = db.users.find((x: { id?: string; profile?: { id: string } }) => (x.id ?? x.profile!.id) !== me && !db.admins.includes(x.id ?? x.profile!.id));
      const themId = them.id ?? them.profile.id;
      db.connections = db.connections.filter((c: { requester_id: string; receiver_id: string }) => ![c.requester_id, c.receiver_id].includes(me) || ![c.requester_id, c.receiver_id].includes(themId));
      const now = Date.now();
      db.connections.push({ id: 'c-polish', requester_id: me, receiver_id: themId, status: 'accepted', created_at: new Date(now - 9e6).toISOString(), updated_at: new Date(now - 9e6).toISOString() });
      for (let i = 0; i < 70; i++) {
        const at = new Date(now - (70 - i) * 60_000).toISOString();
        db.messages.push({ id: `m-polish-${i}`, connection_id: 'c-polish', sender_id: themId, body: `Note number ${i}`, created_at: at, read_at: i < 50 ? at : null });
      }
      localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
      return themId as string;
    });
    await p.goto(`/chat/${other}`);
    await expect(p.getByTestId('unread-divider')).toBeInViewport();
    await expect(p.getByText('Note number 69')).not.toBeInViewport();
    const jump = p.getByRole('button', { name: 'Jump to latest' });
    expect((await jump.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await p.mouse.move(0, 0); await p.waitForTimeout(700);
    const axe = await new AxeBuilder({ page: p }).analyze();
    expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await jump.click();
    await expect(p.getByTestId('day-mark').first()).toBeAttached();
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await p.getByRole('button', { name: /Note number 69/ }).click();
    await p.getByRole('button', { name: 'Copy' }).click();
    expect(await p.evaluate(() => navigator.clipboard.readText())).toBe('Note number 69');
    await expect(p.getByText('Note number 69')).toBeInViewport();
    await expect(jump).toHaveCount(0);
    await p.locator('#chat-input').fill('x'.repeat(960));
    await expect(p.getByTestId('chars-left')).toHaveText('40 / 1000');
    await p.locator('#chat-input').fill('');
    await p.locator('#chat-input').fill('typed while offline');
    await ctx.setOffline(true);
    await expect(p.getByTestId('send-offline')).toBeVisible();
    await expect(p.getByRole('button', { name: 'Send', exact: true })).toBeDisabled();
    await p.locator('#chat-input').press('Enter');
    await expect(p.locator('#chat-input')).toHaveValue('typed while offline');
    await ctx.setOffline(false);
    await expect(p.getByTestId('send-offline')).toHaveCount(0);
    await p.locator('#chat-input').fill('');
    await expect(p.getByText('Note number 5', { exact: false }).first()).toBeAttached();
    await expect(p.getByTestId('messages').locator(':scope > li button[aria-expanded]')).toHaveCount(50);
    await p.getByRole('button', { name: 'Show earlier messages' }).click();
    await expect(p.getByTestId('messages').locator(':scope > li button[aria-expanded]')).toHaveCount(70);
    await expect(p.getByRole('button', { name: 'Show earlier messages' })).toHaveCount(0);
    await p.reload();
    await expect(p.getByText('Note number 69')).toBeInViewport();
    await expect(p.getByTestId('unread-divider')).toHaveCount(0);
    await ctx.close();
  });
}
