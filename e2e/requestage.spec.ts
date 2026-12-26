import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { login, newCtx, parkApp, SCHEMES } from './helpers';

for (const scheme of SCHEMES) {
  test(`pending requests show how long they have waited, only from one day on (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 390, height: 844, scheme });
    const p = await ctx.newPage();
    await login(p, 'aarav.joshi1@college.edu');
    await parkApp(p);
    await p.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
      const id = (m: string) => db.users.find((u: { email: string }) => u.email.startsWith(m)).id;
      const at = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
      db.connections = [
        { id: 'c-old', requester_id: id('ananya'), receiver_id: id('aarav'), status: 'pending', created_at: at(500), updated_at: at(50) },
        { id: 'c-new', requester_id: id('vihaan'), receiver_id: id('aarav'), status: 'pending', created_at: at(500), updated_at: at(2) },
      ];
      localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    });
    await p.goto('/dashboard');
    const ages = p.getByTestId('request-age');
    await expect(p.getByTestId('pending-list').locator('li')).toHaveCount(2);
    await expect(ages).toHaveCount(1);
    await expect(ages).toHaveText('Waiting 2d for your answer');
    await audit(p, `request age ${scheme}`);
    await ctx.close();
  });
}
