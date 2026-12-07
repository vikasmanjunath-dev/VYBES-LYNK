import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('feed: story, poll vote, anonymous confession through moderation, reports hide it, moderator looks up the author', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const a = await ctx.newPage();
  await login(a, 'ananya.kulkarni2@college.edu');
  await a.getByRole('link', { name: 'Circles' }).first().click();
  await a.getByRole('radio', { name: 'Feed' }).click();
  await expect(a).toHaveURL(/\/feed$/);

  // story
  await a.getByRole('button', { name: 'New story' }).click();
  const dlg = a.getByRole('dialog', { name: 'New story' });
  await expect(dlg.getByRole('button', { name: 'Post', exact: true })).toBeDisabled();
  await dlg.getByLabel('What is happening?').fill('contact me @someone');
  await dlg.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(a.getByText('Please leave out links')).toBeVisible();
  await dlg.getByLabel('What is happening?').fill('Chai is back at the north canteen');
  await dlg.getByRole('button', { name: 'Grape' }).click();
  await dlg.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(a.getByTestId('feed-list')).toContainText('Chai is back at the north canteen');

  // poll
  await a.getByRole('radio', { name: 'Polls' }).click();
  await a.getByRole('button', { name: 'New poll' }).click();
  const pd = a.getByRole('dialog', { name: 'New poll' });
  await pd.getByLabel('Question').fill('Which fest should we have first?');
  await pd.getByLabel('Option 1').fill('Tech');
  await pd.getByLabel('Option 2').fill('Cultural');
  await pd.getByRole('button', { name: 'Post', exact: true }).click();
  const mine = a.getByTestId('feed-card').filter({ hasText: 'Which fest should we have first?' });
  await expect(mine.getByTestId('poll-result')).toHaveCount(2);   // the author sees results, cannot vote

  // another student votes
  const b = await ctx.newPage();
  await login(b, 'aarav.joshi1@college.edu');
  await b.goto('/feed');
  await b.getByRole('radio', { name: 'Polls' }).click();
  const theirs = b.getByTestId('feed-card').filter({ hasText: 'Which fest should we have first?' });
  await expect(theirs.getByTestId('poll-meta')).not.toContainText('vote');   // no results before voting
  await theirs.getByRole('button', { name: 'Cultural' }).click();
  await expect(theirs.getByTestId('poll-meta')).toContainText('1 vote');
  await expect(theirs).toContainText('(your vote)');

  // confession: anonymous, waits for a moderator
  await a.getByRole('radio', { name: 'Confessions' }).click();
  await a.getByRole('button', { name: 'Confess' }).first().click();
  const cd = a.getByRole('dialog', { name: 'New confession' });
  await expect(cd.getByTestId('confession-note')).toContainText('every look-up is logged');
  await cd.getByLabel('Your confession').fill('I still sleep with the lights on before every viva.');
  await cd.getByRole('button', { name: 'Send for a check' }).click();
  await expect(a.getByTestId('feed-card').filter({ hasText: 'sleep with the lights on' })).toContainText('Waiting for a moderator');
  await b.getByRole('radio', { name: 'Confessions' }).click();
  await expect(b.getByTestId('feed-list')).not.toContainText('sleep with the lights on');

  const m = await ctx.newPage();
  await login(m, 'admin@college.edu');
  await m.goto('/admin');
  await m.getByRole('radio', { name: 'Feed', exact: true }).click();
  const pend = m.getByRole('listitem', { name: 'Confession waiting for a check' }).filter({ hasText: 'sleep with the lights on' });
  await expect(pend).not.toContainText('Ananya');   // moderators see text only
  await pend.getByRole('button', { name: 'Approve' }).click();
  await expect(m.getByText('Approved').first()).toBeVisible();

  await b.reload();
  await b.getByRole('radio', { name: 'Confessions' }).click();
  const seen = b.getByTestId('feed-card').filter({ hasText: 'sleep with the lights on' });
  await expect(seen).toContainText('Anonymous');
  await expect(seen).not.toContainText('Ananya');
  await b.waitForTimeout(500);
  const r = await new AxeBuilder({ page: b }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);

  // three students report it: it disappears; the moderator can look up the author, with a reason
  const report = async (page: typeof b, reason: string) => {
    await page.goto('/feed');
    await page.getByRole('radio', { name: 'Confessions' }).click();
    const c = page.getByTestId('feed-card').filter({ hasText: 'sleep with the lights on' });
    await expect(async () => {
      await c.getByRole('button', { name: /^More actions/ }).click();
      await page.getByRole('menuitem', { name: 'Report this confession' }).click({ timeout: 3000 });
    }).toPass({ timeout: 20000 });
    await page.getByRole('dialog').getByLabel('What is wrong?').fill(reason);
    await page.getByRole('dialog').getByRole('button', { name: 'Send report' }).click();
    await expect(page.getByText('Report sent')).toBeVisible();
  };
  await report(b, 'Names someone in my class');
  const c3 = await ctx.newPage(); await login(c3, 'vihaan.menon3@college.edu'); await report(c3, 'Targets a group');
  const c4 = await ctx.newPage(); await login(c4, 'diya.rao4@college.edu'); await report(c4, 'Bullying');
  await b.goto('/feed'); await b.getByRole('radio', { name: 'Confessions' }).click();
  await expect(b.getByTestId('feed-list')).not.toContainText('sleep with the lights on');   // hidden at three reports

  await m.goto('/admin');
  await m.getByRole('radio', { name: 'Feed', exact: true }).click();
  const rep = m.getByTestId('feed-reports').getByRole('listitem').first();
  await expect(rep).toContainText('3 people reported');
  await expect(rep).toContainText('by anonymous');
  await rep.getByRole('button', { name: 'Who wrote it' }).click();
  const rd = m.getByRole('dialog', { name: 'Who wrote this confession?' });
  await expect(rd.getByRole('button', { name: 'Look up and log' })).toBeDisabled();
  await rd.getByLabel(/^Why do you need to know/).fill('Several students reported bullying');
  await rd.getByRole('button', { name: 'Look up and log' }).click();
  await expect(rd.getByTestId('revealed')).toContainText('Ananya Kulkarni');
  await ctx.close();
});
