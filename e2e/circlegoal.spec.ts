import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { login, newCtx, parkApp, SCHEMES } from './helpers';

for (const scheme of SCHEMES) {
  test(`circle of five: the dashboard says how many connections are left, and goes quiet at five (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 390, height: 844, scheme });
    const p = await ctx.newPage();
    await login(p, 'aarav.joshi1@college.edu');
    const setCount = (n: number) => p.evaluate((count) => {
      const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
      const me = db.users.find((u: { email: string }) => u.email.startsWith('aarav')).id;
      const others = db.users.filter((u: { id: string }) => u.id !== me).slice(0, count);
      const at = new Date(Date.now() - 5 * 86_400_000).toISOString();
      db.connections = others.map((o: { id: string }, i: number) => ({ id: `c-g${i}`, requester_id: me, receiver_id: o.id, status: 'accepted', created_at: at, updated_at: at }));
      db.messages = [];
      localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    }, n);
    await parkApp(p);
    await setCount(2);
    await p.goto('/dashboard');
    await expect(p.getByTestId('circle-goal')).toHaveText(/^3 more to fill your circle of five/);
    await audit(p, `circle goal ${scheme}`);
    await p.getByTestId('circle-goal').click();
    await expect(p).toHaveURL(/tab=foryou/);
    await parkApp(p);
    await setCount(5);
    await p.goto('/dashboard');
    await expect(p.getByTestId('connections-list')).toBeVisible();
    await expect(p.getByTestId('circle-goal')).toHaveCount(0);
    await ctx.close();
  });
}
