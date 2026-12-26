import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { login, newCtx, SCHEMES, parkApp } from './helpers';

/** The pages you reach by opening one thing: they have no tab of their own, so the page audits missed them. */
for (const scheme of SCHEMES) {
  test(`detail pages: axe, overflow and 44 px targets - ${scheme}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const ctx = await newCtx(browser, { width: 360, height: 800, scheme });
    const page = await ctx.newPage();
    await login(page); // the default student has a connection, so a chat exists
    for (const [list, prefix] of [['/circles', '/circles/'], ['/events', '/events/'], ['/teamups', '/teamups/']] as const) {
      await page.goto(list);
      const link = page.locator(`main a[href^="${prefix}"]`).first();
      await expect(link, `${list} links to ${prefix}`).toBeVisible();
      await link.click();
      await expect(page).toHaveURL(new RegExp(prefix));
      await expect(page.locator('main')).toBeVisible();
      await audit(page, `${prefix} (${scheme})`);
    }
    // a fresh account has no connection yet: make one in the demo store, then open the chat
    await parkApp(page);
    const other = await page.evaluate(() => {
      const me = sessionStorage.getItem('vl-demo-session')!;
      const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
      const them = db.users.map((u: { id?: string; profile?: { id: string } }) => u.id ?? u.profile!.id).find((id: string) => id !== me && !db.admins.includes(id));
      const at = new Date(Date.now() - 60_000).toISOString();
      db.connections = db.connections.filter((c: { requester_id: string; receiver_id: string }) => ![c.requester_id, c.receiver_id].includes(me) || ![c.requester_id, c.receiver_id].includes(them));
      db.connections.push({ id: 'c-a11y', requester_id: me, receiver_id: them, status: 'accepted', created_at: at, updated_at: at });
      db.messages.push({ id: 'm-a11y', connection_id: 'c-a11y', sender_id: them, body: 'Hello', created_at: at, read_at: null });
      localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
      return them as string;
    });
    await page.goto(`/chat/${other}`);
    await expect(page.locator('#chat-input')).toBeVisible();
    await audit(page, `/chat/ (${scheme})`);
    await page.goto(`/u/${other}`);
    await expect(page.locator('h1').first()).toBeVisible();
    await audit(page, `/u/ (${scheme})`);
    await ctx.close();
  });
}

/** Forms that open on top of a page: nothing else audited them while open. */
for (const scheme of SCHEMES) {
  test(`create dialogs: axe, overflow and 44 px targets - ${scheme}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const ctx = await newCtx(browser, { width: 360, height: 800, scheme });
    const page = await ctx.newPage();
    await login(page);
    for (const path of ['/boards', '/teamups', '/events', '/circles']) {
      await page.goto(path);
      await page.getByRole('main').getByRole('button', { name: /new|post|start|create/i }).first().click();
      await expect(page.getByRole('dialog'), `${path} opens a dialog`).toBeVisible();
      await audit(page, `${path} dialog (${scheme})`);
      await page.keyboard.press('Escape');
    }
    await ctx.close();
  });
}
