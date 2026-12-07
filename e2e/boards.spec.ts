import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('boards: post, find, ride safety note, close, report, admin hide', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const a = await ctx.newPage();
  await login(a, 'ananya.kulkarni2@college.edu');
  await a.getByRole('link', { name: 'Circles' }).first().click();
  await a.getByRole('radio', { name: 'Boards' }).click();
  await expect(a).toHaveURL(/\/boards$/);
  await a.getByRole('button', { name: 'New post' }).click();
  const dlg = a.getByRole('dialog', { name: 'New board post' });
  await expect(dlg.getByRole('button', { name: 'Post', exact: true })).toBeDisabled();
  await dlg.getByLabel(/^Title/).fill('Blue umbrella near library');
  await dlg.getByLabel('Place (optional)').fill('Library');
  await expect(dlg.getByTestId('ride-safety')).toHaveCount(0);
  await dlg.getByLabel('Type').selectOption('ride_offer');
  await expect(dlg.getByTestId('ride-safety')).toContainText('public place');
  await dlg.getByLabel('Type').selectOption('lost');
  await dlg.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(a.getByText('Posted').first()).toBeVisible();
  await expect(a.getByTestId('board-list')).toContainText('Blue umbrella near library');
  await expect(a.getByTestId('board-card').filter({ hasText: 'Blue umbrella near library' }).getByTestId('board-expiry')).toContainText('Expires in 6 days');

  // a ride post with a time, then notes need a subject
  await a.getByRole('button', { name: 'New post' }).click();
  const d2 = a.getByRole('dialog', { name: 'New board post' });
  await d2.getByLabel('Type').selectOption('notes');
  await d2.getByLabel(/^Title/).fill('Thermo unit 2 notes');
  await expect(d2.getByRole('button', { name: 'Post', exact: true })).toBeDisabled();
  await d2.getByLabel(/^Subject/).fill('Physics');
  await d2.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(a.getByTestId('board-list')).toContainText('Physics');

  const b = await ctx.newPage();
  await login(b, 'aarav.joshi1@college.edu');
  await b.goto('/boards');
  await b.getByLabel('Search boards').fill('umbrella');
  const card = b.getByTestId('board-card').filter({ hasText: 'Blue umbrella near library' });
  await expect(card).toContainText('Library');
  await expect(card.getByRole('link', { name: /Ananya Kulkarni/ }).first()).toBeVisible();
  // late-loading extras can shift the layout, and the menu closes on scroll: retry the open
  await expect(async () => {
    await b.getByRole('button', { name: /^More actions for Blue umbrella/ }).click();
    await b.getByRole('menuitem', { name: 'Report this post' }).click({ timeout: 3000 });
  }).toPass({ timeout: 20000 });
  await b.getByRole('dialog').getByLabel('What is wrong?').fill('Looks like spam');
  await b.getByRole('dialog').getByRole('button', { name: 'Send report' }).click();
  await expect(b.getByText('Report sent')).toBeVisible();

  // author closes one post: it leaves the board for others
  await a.getByTestId('board-card').filter({ hasText: 'Thermo unit 2 notes' }).getByRole('button', { name: 'Close post' }).click();
  await expect(a.getByTestId('board-card').filter({ hasText: 'Thermo unit 2 notes' }).getByRole('button', { name: 'Reopen' })).toBeVisible();
  await b.getByLabel('Search boards').fill('Thermo unit 2');
  await expect(b.getByTestId('board-card').filter({ hasText: 'Thermo unit 2 notes' })).toHaveCount(0);

  const mod = await ctx.newPage();
  await login(mod, 'admin@college.edu');
  await mod.goto('/admin');
  await mod.getByRole('radio', { name: 'Boards' }).click();
  await expect(mod.getByTestId('board-reports')).toContainText('Blue umbrella near library');
  await mod.getByRole('button', { name: 'Hide board post Blue umbrella near library' }).click();
  await mod.getByRole('dialog').getByRole('button', { name: 'Hide board post' }).click();
  await expect(mod.getByText('No open board post reports.')).toBeVisible();
  await b.getByLabel('Search boards').fill('umbrella');
  await b.reload();
  await b.getByLabel('Search boards').fill('umbrella');
  await expect(b.getByTestId('board-card')).toHaveCount(0);
  await ctx.close();
});

test('chat reactions: react, replace, both people see counts, remove', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const a = await ctx.newPage();
  await login(a, 'aarav.joshi1@college.edu');
  const b = await ctx.newPage();
  await login(b, 'ananya.kulkarni2@college.edu');
  await a.goto('/find');
  await a.getByLabel(/search/i).first().fill('Ananya');
  const card = a.getByRole('article', { name: 'Ananya Kulkarni' });
  await card.getByRole('button', { name: /^Connect/ }).click();
  await expect(card.getByText('Requested')).toBeVisible();
  await b.goto('/dashboard');
  await b.getByRole('button', { name: /^Accept/ }).first().click();
  await b.waitForTimeout(400);

  await a.goto('/find');
  await a.getByLabel(/search/i).first().fill('Ananya');
  await a.getByRole('article', { name: 'Ananya Kulkarni' }).getByRole('link', { name: 'Ananya Kulkarni' }).click();
  await a.getByRole('link', { name: 'Message' }).click();
  await a.getByRole('textbox', { name: 'Message' }).fill('see you at the library');
  await a.getByRole('button', { name: 'Send' }).click();
  await expect(a.getByTestId('messages')).toContainText('see you at the library');

  await b.goto('/find');
  await b.getByLabel(/search/i).first().fill('Aarav');
  await b.getByRole('article', { name: 'Aarav Joshi' }).getByRole('link', { name: 'Aarav Joshi' }).click();
  await b.getByRole('link', { name: 'Message' }).click();
  const bubble = b.getByRole('button', { name: /see you at the library/ });
  await expect(bubble).toBeVisible();
  await bubble.click();
  await expect(b.getByTestId('reaction-bar')).toBeVisible();
  await b.waitForTimeout(700);
  const ax = await new AxeBuilder({ page: b }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(ax.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`), 'chat with reaction bar').toEqual([]);
  await b.getByRole('button', { name: 'Love', exact: true }).click();
  await expect(b.getByTestId('reaction-bar')).toHaveCount(0);
  await expect(b.getByTestId('reaction-counts')).toContainText('1');
  await b.getByTestId('reaction-counts').getByRole('button', { name: 'Love, 1' }).click();   // pressing my own removes it
  await expect(b.getByTestId('reaction-counts')).toHaveCount(0);
  await bubble.click();
  await b.getByRole('button', { name: 'Haha', exact: true }).click();

  await expect(a.getByTestId('reaction-counts')).toContainText('1', { timeout: 15_000 });
  await expect(a.getByRole('button', { name: 'Haha, 1' })).toBeVisible();
  await a.getByRole('button', { name: 'Haha, 1' }).click();   // I add the same reaction: count is 2
  await expect(a.getByRole('button', { name: 'Haha, 2' })).toBeVisible();

  // report one message (the other person's), not my own
  await expect(a.getByRole('button', { name: 'Report this message' })).toHaveCount(0);
  await bubble.click();
  await b.getByRole('button', { name: 'Report this message' }).click();
  const rd = b.getByRole('dialog', { name: 'Report this message' });
  await expect(rd).toBeVisible();
  await rd.getByRole('button', { name: 'Send report' }).click();
  await expect(b.getByText('Report sent').first()).toBeVisible();
  await ctx.close();
});

for (const scheme of ['light', 'dark'] as const) {
  test(`boards: axe on the board and the composer - ${scheme}`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 412, height: 915, scheme });
    const p = await ctx.newPage();
    await login(p, 'aarav.joshi1@college.edu');
    await p.goto('/boards');
    await expect(p.getByTestId('board-card').first()).toBeVisible();
    const check = async (label: string) => {
      await p.waitForTimeout(700);
      const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`), label).toEqual([]);
      expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${label}: overflow`).toBeLessThanOrEqual(0);
    };
    await check('board');
    await p.getByRole('button', { name: 'New post' }).click();
    await p.getByRole('dialog').getByLabel('Type').selectOption('ride_need');
    await check('composer');
    await ctx.close();
  });
}

test('boards: upvote a note, add a photo to a lost post', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const a = await ctx.newPage();
  await login(a, 'ananya.kulkarni2@college.edu');
  await a.goto('/boards');
  const post = async (type: string, title: string, subject?: string) => {
    await a.getByRole('button', { name: 'New post' }).click();
    const d = a.getByRole('dialog', { name: 'New board post' });
    await d.getByLabel('Type').selectOption(type);
    await d.getByLabel(/^Title/).fill(title);
    if (subject) await d.getByLabel(/^Subject/).fill(subject);
    await d.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(a.getByTestId('board-list')).toContainText(title);
  };
  await post('notes', 'Votable DSA notes', 'DSA');
  await post('lost', 'Lost grey bottle');
  const mine = a.getByTestId('board-card').filter({ hasText: 'Votable DSA notes' });
  await expect(mine.getByTestId('board-votes')).toContainText('0 upvotes');
  await expect(mine.getByTestId('board-vote')).toHaveCount(0);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGN48fIhVsQwtCQAaHWsgeR/k14AAAAASUVORK5CYII=', 'base64');
  const lost = a.getByTestId('board-card').filter({ hasText: 'Lost grey bottle' });
  await lost.getByTestId('photo-input').setInputFiles({ name: 'b.png', mimeType: 'image/png', buffer: png });
  await a.getByRole('dialog', { name: 'Add this photo?' }).getByRole('button', { name: 'Add photo' }).click();
  await expect(lost.getByTestId('board-photo')).toBeVisible();
  await lost.getByRole('button', { name: 'Remove photo' }).click();
  await expect(lost.getByTestId('board-photo')).toHaveCount(0);

  const b = await ctx.newPage();
  await login(b, 'aarav.joshi1@college.edu');
  await b.goto('/boards');
  const theirs = b.getByTestId('board-card').filter({ hasText: 'Votable DSA notes' });
  await theirs.getByTestId('board-vote').click();
  await expect(theirs.getByRole('button', { name: 'Upvote · 1' })).toHaveAttribute('aria-pressed', 'true');
  await ctx.close();
});

test('boards: internships and placement posts show a safety note and refuse fees or contact details; mentor match appears', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const a = await ctx.newPage();
  await login(a, 'ananya.kulkarni2@college.edu');
  await a.goto('/boards');
  await a.getByRole('button', { name: 'New post' }).click();
  const dlg = a.getByRole('dialog', { name: 'New board post' });
  await dlg.getByLabel('Type').selectOption('referral');
  await expect(dlg.getByTestId('career-safety')).toContainText('Never pay to apply');
  await dlg.getByLabel(/^Title/).fill('Acme referral');
  await dlg.getByLabel(/^Subject/).fill('Acme');
  await dlg.getByLabel(/^Details/).fill('Pay Rs 500 and I will refer you');
  await expect(dlg.getByText(/fees, deposits, OTPs/)).toBeVisible();
  await expect(dlg.getByRole('button', { name: 'Post', exact: true })).toBeDisabled();
  await dlg.getByLabel(/^Details/).fill('Happy to refer people who did well in the OA.');
  await dlg.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(a.getByTestId('board-list')).toContainText('Acme referral');

  // an ask for a mentor and an offer on the same subject are matched
  const offer = await ctx.newPage();
  await login(offer, 'vihaan.menon3@college.edu');
  await offer.goto('/boards');
  await offer.getByRole('button', { name: 'New post' }).click();
  const od = offer.getByRole('dialog', { name: 'New board post' });
  await od.getByLabel('Type').selectOption('mentor_offer');
  await od.getByLabel(/^Title/).fill('Happy to help with DSA');
  await od.getByLabel(/^Subject/).fill('DSA');
  await od.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(offer.getByTestId('board-list')).toContainText('Happy to help with DSA');
  await a.getByRole('button', { name: 'New post' }).click();
  const ad = a.getByRole('dialog', { name: 'New board post' });
  await ad.getByLabel('Type').selectOption('mentor_ask');
  await ad.getByLabel(/^Title/).fill('Need DSA help');
  await ad.getByLabel(/^Subject/).fill('dsa');
  await ad.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(a.getByTestId('mentor-matches')).toContainText('Vihaan');
  await ctx.close();
});
