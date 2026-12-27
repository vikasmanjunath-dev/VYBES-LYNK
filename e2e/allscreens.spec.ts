import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { sizes } from './audit';
import { login, newCtx, parkApp } from './helpers';

/** Every screen: axe in dark theme at the largest text size, and no sideways scroll or small control at 320 px in each language. */
const STUDENT = ['/dashboard', '/find', '/find?tab=foryou', '/inbox', '/calendar', '/activity', '/search', '/circles', '/teamups', '/boards', '/study', '/feed', '/events', '/map', '/profile', '/safety', '/terms', '/privacy', '/join', '/nope'];
const OUT = ['/login', '/signup', '/forgot-password', '/reset-password', '/terms', '/privacy', '/safety', '/join'];

async function settle(page: Page) {
  await expect(page.locator('main, h1').first()).toBeVisible();
  await page.waitForTimeout(700);
}

/** Detail screens are reached the way a student reaches them; ids differ per run. */
async function details(page: Page) {
  const out: string[] = [];
  // a chat needs a connection and the seed has none: write one into the demo database while the app is away
  await parkApp(page);
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
    const me = db.users.find((u: { email: string }) => u.email === 'aarav.joshi1@college.edu').id;
    const other = db.users.find((u: { email: string }) => u.email === 'ananya.kulkarni2@college.edu').id;
    const at = new Date().toISOString();
    db.connections.push({ id: crypto.randomUUID(), requester_id: other, receiver_id: me, status: 'accepted', created_at: at, updated_at: at });
    localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
  });
  await page.goto('/dashboard');
  await expect(page.locator('main a[href^="/chat/"]').first()).toBeVisible();
  for (const [list, prefix] of [['/circles', '/circles/'], ['/events', '/events/'], ['/teamups', '/teamups/'], ['/dashboard', '/chat/'], ['/find', '/u/'], ['/dashboard', '/u/']] as const) {
    if (out.some((p) => p.startsWith(prefix))) continue;
    await page.goto(list);
    await settle(page);
    const link = page.locator(`main a[href^="${prefix}"]`);
    if (await link.count()) out.push((await link.first().getAttribute('href'))!);
  }
  return out;
}

async function axe(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).analyze();
  expect.soft(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), `${label}: axe`).toEqual([]);
}

async function fits(page: Page, label: string) {
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${label}: horizontal overflow`).toBeLessThanOrEqual(0);
  expect.soft((await sizes(page)).filter((s) => s.w < 44 || s.h < 44).map((s) => `${s.label} ${s.w}x${s.h}`), `${label}: controls under 44 px`).toEqual([]);
}

const prefs = (page: Page, lang: string, size: string) => page.evaluate(([l, z]) => { localStorage.setItem('vl-lang', l!); localStorage.setItem('vl-theme', 'dark'); localStorage.setItem('vl-textsize', z!); }, [lang, size]);

for (const who of ['student', 'signed out', 'admin'] as const) {
  for (const mode of ['axe', 'axe hi', 'axe kn', 'en', 'hi', 'kn'] as const) {
    test(`${who} screens: ${mode.startsWith('axe') ? `${mode}, dark, largest text` : `320px ${mode}`}`, async ({ browser }) => {
      test.setTimeout(300_000);
      const ctx = await newCtx(browser, { width: 320, height: 700, scheme: 'dark', reducedMotion: true });
      const page = await ctx.newPage();
      if (who === 'signed out') await page.goto('/login'); else await login(page, who === 'admin' ? 'admin@college.edu' : undefined);
      const scan = mode.startsWith('axe');
      await prefs(page, mode === 'axe' ? 'en' : mode.replace('axe ', ''), scan ? 'xlarge' : 'default');
      const paths = who === 'student' ? [...STUDENT, ...(await details(page))] : who === 'admin' ? ['/admin'] : OUT;
      if (who === 'student') expect(paths.filter((p) => /^\/(circles|events|teamups|chat|u)\//.test(p)), 'detail screens found').toHaveLength(5);
      for (const path of paths) {
        await page.goto(path);
        await settle(page);
        if (scan) await axe(page, `${path} ${mode}`); else await fits(page, `${path} ${mode}`);
        // map pins are built outside React: their names must follow the language too
        if (path === '/map' && (mode === 'hi' || mode === 'kn')) {
          await expect(page.locator('.leaflet-marker-icon').first()).toBeVisible();
          await expect(page.locator('.leaflet-marker-icon[title*="people"], .leaflet-marker-icon[title*="hidden from"]')).toHaveCount(0);
        }
      }
      await ctx.close();
    });
  }
}
