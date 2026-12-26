import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { login, newCtx, SCHEMES, parkApp } from './helpers';

for (const scheme of SCHEMES) {
  test(`new connection: marked for 48 hours after accepting, not after (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 390, height: 844, scheme });
    const p = await ctx.newPage();
    await login(p, 'aarav.joshi1@college.edu');
    await parkApp(p);
    await p.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
      const id = (mail: string) => db.users.find((u: { email: string }) => u.email.startsWith(mail)).id;
      const at = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
      db.connections = [
        { id: 'c-new', requester_id: id('aarav'), receiver_id: id('ananya'), status: 'accepted', created_at: at(500), updated_at: at(3) },
        { id: 'c-old', requester_id: id('aarav'), receiver_id: id('vihaan'), status: 'accepted', created_at: at(500), updated_at: at(100) },
      ];
      db.messages = [];
      localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    });
    await p.goto('/dashboard');
    const list = p.getByTestId('connections-list');
    await expect(list).toBeVisible();
    await expect(list.getByTestId('new-connection')).toHaveCount(1);
    await expect(list.locator('li', { hasText: 'Ananya' }).getByTestId('new-connection')).toHaveText('New connection');
    await audit(p, `new connection ${scheme}`);
    await list.locator('li', { hasText: 'Ananya' }).getByRole('link').first().click();
    await expect(p.getByTestId('connected-since')).toHaveText('Connected today');
    await p.goBack();
    await list.locator('li', { hasText: 'Vihaan' }).getByRole('link').first().click();
    await expect(p.getByTestId('connected-since')).toHaveText('Connected 4 days ago');
    await ctx.close();
  });
}
