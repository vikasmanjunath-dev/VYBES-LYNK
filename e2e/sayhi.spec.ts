import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { login, newCtx, parkApp, SCHEMES } from './helpers';

for (const scheme of SCHEMES) {
  test(`say hi: a new connection nobody has written to is suggested until someone writes (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 390, height: 844, scheme });
    const p = await ctx.newPage();
    await login(p, 'aarav.joshi1@college.edu');
    await parkApp(p);
    await p.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
      const id = (mail: string) => db.users.find((u: { email: string }) => u.email.startsWith(mail)).id;
      const stamp = new Date(Date.now() - 2 * 3_600_000).toISOString();
      db.connections = [{ id: 'c-sayhi', requester_id: id('aarav'), receiver_id: id('ananya'), status: 'accepted', created_at: stamp, updated_at: stamp }];
      db.messages = [];
      localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    });
    await p.goto('/dashboard');
    const card = p.getByTestId('say-hi');
    await expect(card).toContainText('Say hi to Ananya', { timeout: 15_000 });
    await audit(p, `say hi card ${scheme}`);
    await card.getByRole('link', { name: 'Say hi' }).click();
    await expect(p).toHaveURL(/chat\//);
    await p.getByRole('textbox').fill('Hi Ananya!');
    await p.getByRole('button', { name: /^Send/ }).click();
    await expect(p.getByText('Hi Ananya!')).toBeVisible();
    await expect.poll(() => p.evaluate(() => JSON.parse(localStorage.getItem('vl-demo-db-v2')!).messages.length)).toBe(1);   // saved, not just shown
    await p.goto('/dashboard');
    await expect(p.getByTestId('connections-list')).toBeVisible();
    await expect(card).toHaveCount(0);
    await ctx.close();
  });
}
