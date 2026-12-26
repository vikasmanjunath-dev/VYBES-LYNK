import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { login, newCtx, SCHEMES, parkApp } from './helpers';

for (const scheme of SCHEMES) {
  test(`moderation queue: stalking first, then longest wait, overdue readable (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 780, scheme });
    const p = await ctx.newPage();
    await login(p, 'admin@college.edu');
    await parkApp(p);
    await p.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
      const people = db.users.filter((u: { id: string }) => !db.admins.includes(u.id));
      const row = (id: string, reported: number, category: string, hoursAgo: number) => ({
        id, reporter_id: people[0].id, reported_id: people[reported].id, reason: `case ${id}`, category,
        created_at: new Date(Date.now() - hoursAgo * 3_600_000).toISOString(), status: 'open', action: null, admin_note: null,
      });
      db.reports = [row('new-spam', 1, 'spam', 1), row('old-spam', 2, 'spam', 30), row('new-stalking', 3, 'stalking', 2)];
      localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    });
    await p.goto('/dashboard');
    const card = p.getByTestId('moderator-card');
    await expect(card).toContainText('3 reports waiting for review');
    await expect(card).toContainText('overdue, waiting 30 h');
    await expect(card).toContainText('1 about stalking');
    await audit(p, `moderator card ${scheme}`);
    await card.click();
    await expect(p).toHaveURL(/admin/);
    const rows = p.getByTestId('reports').locator(':scope > li');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText('case new-stalking');
    await expect(rows.nth(1)).toContainText('case old-spam');
    await expect(rows.nth(1)).toContainText('overdue, waiting 30 h');
    await expect(rows.nth(2)).toContainText('case new-spam');
    await expect(p.getByTestId('queue-summary')).toHaveText('3 open, 1 waiting over 24 h');
    await audit(p, `moderation queue ${scheme}`);
    await ctx.close();
  });
}
