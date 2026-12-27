import { expect, test, type Page } from '@playwright/test';
import { MOD } from '../src/lib/i18nMod';
import { keyboardDialog, login, newCtx, parkApp, sizes } from './helpers';

const LONG = `see https://example.com/${'a'.repeat(90)}`;

/** One open item in every moderator queue, with unbroken text that would stretch a narrow screen. */
async function seed(p: Page) {
  await parkApp(p);
  await p.evaluate((long) => {
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
    const [a, b] = db.users.filter((u: { id: string }) => !db.admins.includes(u.id));
    const at = new Date(Date.now() - 30 * 3_600_000).toISOString();
    const base = { reporter_id: a.id, reason: long, status: 'open', action: null, admin_note: null, created_at: at, resolved_at: null };
    db.reports = [{ id: 'r', reported_id: b.id, category: 'stalking', ...base }];
    db.circleReports = [{ id: 'c', circle_id: db.circles[0].id, ...base }];
    db.teamupReports = [{ id: 't', teamup_id: db.teamups[0].id, ...base }];
    db.eventReports = [{ id: 'e', event_id: db.events[0].id, ...base }];
    db.boardReports = [{ id: 'b', post_id: db.boardPosts[0].id, ...base }];
    db.appeals = [{ id: 'ap', user_id: b.id, message: long, status: 'pending', created_at: at, decision_note: null }];
    db.feedback = [{ id: 'f', user_id: a.id, kind: 'bug', body: long, page: `/${'p'.repeat(80)}`, status: 'new', created_at: at }];
    localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    const post = { author_id: b.id, body: long, options: null, mood: null, created_at: at, expires_at: new Date(Date.now() + 86_400_000).toISOString(), decision_note: null, kind: 'confession' };
    localStorage.setItem('vl-demo-feed', JSON.stringify({ seeded: true, votes: [], hearts: [], reveals: [], log: [], posts: [{ id: 'p1', status: 'active', ...post }, { id: 'p2', status: 'pending', ...post }], reports: [{ id: 'fr', post_id: 'p1', ...base }] }));
    localStorage.setItem('vl-demo-verif', JSON.stringify({ verified: [], rows: [{ id: 'v', user_id: b.id, full_name: b.full_name, branch: 'CSE', year: 2, method: 'id_card', note: long, status: 'pending', photo: null, created_at: at }] }));
  }, LONG);
}

async function check(p: Page, where: string) {
  await p.waitForTimeout(400); // list loaded, dialog finished popping in
  expect((await sizes(p)).filter((s) => s.w < 44 || s.h < 44), `${where}: controls under 44 px`).toEqual([]);
  const over = await p.evaluate(() => Math.max(...[document.documentElement, document.querySelector('#main'), document.querySelector('[role=dialog]')].map((e) => (e ? e.scrollWidth - e.clientWidth : 0))));
  const wide = over <= 0 ? [] : await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5 && !e.closest('.overflow-x-auto')).slice(0, 4).map((e) => `${e.tagName}.${e.className} "${e.textContent?.slice(0, 40)}"`));
  expect(wide, `${where}: elements past the right edge`).toEqual([]);
  expect(over, `${where}: horizontal overflow`).toBeLessThanOrEqual(0);
}

/** Latin words on screen (text and spoken labels) that are not in the seeded data: in HI/KN that means untranslated wording. */
async function english(p: Page) {
  return p.evaluate(() => {
    const data: string[] = [];
    const walk = (v: unknown) => { if (typeof v === 'string') data.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
    for (const k of Object.keys(localStorage)) if (k.startsWith('vl-demo')) walk(JSON.parse(localStorage.getItem(k)!));
    const known = data.join(' ').toLowerCase();
    const roots = [document.querySelector<HTMLElement>('#main'), document.querySelector<HTMLElement>('[role=dialog]')].filter((e): e is HTMLElement => !!e);
    const text = roots.flatMap((r) => [r.innerText, ...[...r.querySelectorAll('[aria-label], [placeholder], img[alt]')].map((e) => ['aria-label', 'placeholder', 'alt'].map((a) => e.getAttribute(a) ?? '').join(' '))]).join(' ');
    return [...new Set((text.match(/[A-Za-z]{3,}/g) ?? []).filter((w) => w !== 'Storage' && !known.includes(w.toLowerCase())))];   // Storage: the dashboard section's own name
  });
}

for (const [lang, i] of [['en', 0], ['hi', 1], ['kn', 2]] as const) test(`T-226 (${lang}): every moderator screen at 360 px has 44 px targets, no sideways scroll and no untranslated words`, async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 360, height: 780 });
  const p = await ctx.newPage();
  await login(p, 'admin@college.edu');
  await seed(p);
  await p.evaluate((l) => localStorage.setItem('vl-lang', l), lang);
  const worded = async (where: string) => { if (lang !== 'en') expect.soft(await english(p), `${where}: untranslated`).toEqual([]); };
  // the action words lead the spoken name in English; in HI/KN "hide" follows the noun
  const actions = new RegExp((['dismiss', 'warn', 'suspend', 'ban', 'remove_photo', 'hide', 'whoBtn'] as const)
    .flatMap((k) => { const w = (MOD as Record<string, readonly string[]>)[k]?.[i]?.replace('{noun}', '').trim(); return w && !w.includes('_') ? [lang === 'en' ? `^${w}` : w] : []; }).join('|'));
  await p.goto('/dashboard');
  await expect(p.getByTestId('moderator-card')).toBeVisible();
  await check(p, 'dashboard with moderator card');
  await p.goto('/admin');
  const tabs = p.getByRole('radiogroup', { name: MOD.what[i] }).getByRole('radio');
  await expect(tabs.first()).toBeVisible();
  const n = await tabs.count();
  expect(n, 'review tabs').toBeGreaterThan(5);
  let dialogs = 0;
  for (let i = 0; i < n; i++) {
    await tabs.nth(i).click();
    const name = (await tabs.nth(i).textContent())!;
    await expect(p.locator('#main li').first(), name).toBeVisible();
    await check(p, name);
    await worded(name);
    // every action that opens a dialog
    for (const action of await p.locator('#main li').first().getByRole('button', { name: actions }).all()) {
      await action.click();
      dialogs++;
      await expect(p.getByRole('dialog')).toBeVisible();
      await check(p, `${name} dialog`);
      await worded(`${name} dialog`);
      await p.keyboard.press('Escape');
      await expect(p.getByRole('dialog')).toBeHidden();
    }
  }
  expect(dialogs, 'dialogs actually opened and measured').toBeGreaterThanOrEqual(10);
  await p.getByRole('radio', { name: MOD.insights[i] }).click();
  await expect(p.getByRole('radiogroup', { name: MOD.what[i] })).toBeHidden();
  await check(p, 'insights');
  await worded('insights');
  await ctx.close();
});

test('T-227: moderator action dialogs work by keyboard alone', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844 });
  const p = await ctx.newPage();
  await login(p, 'admin@college.edu');
  await seed(p);
  await p.goto('/admin');
  const first = p.locator('#main li').first();
  for (const action of [/^Dismiss/, /^Warn/, /^Suspend/, /^Ban/, /^Remove profile photo/]) await keyboardDialog(p, first.getByRole('button', { name: action }));
  for (const [tab, actions] of [['Circles', [/^Dismiss/, /^Hide/]], ['Feed', [/^Who wrote it/]]] as const) {
    await p.getByRole('radio', { name: new RegExp(`^${tab}( \\(\\d+\\))?$`) }).click();
    for (const action of actions) await keyboardDialog(p, p.getByTestId(tab === 'Circles' ? 'circle-reports' : 'feed-reports').getByRole('button', { name: action }));
  }
  await ctx.close();
});
