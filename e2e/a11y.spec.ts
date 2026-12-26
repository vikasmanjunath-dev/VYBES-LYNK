import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { goTab, login, newCtx, openFromList, SCHEMES, VIEWPORTS, parkApp } from './helpers';

async function audit(page: Page, label: string) {
  await page.waitForTimeout(700); // route transitions and the pin drop-in finish first
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `${label}: horizontal overflow`).toBeLessThanOrEqual(0);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('.leaflet-control-attribution').analyze();
  const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), label).toEqual([]);
}

/** axe: zero serious or critical violations on every page, every viewport, light and dark. */
for (const vp of VIEWPORTS) {
  for (const scheme of SCHEMES) {
    test(`axe on every page - ${vp.name} ${scheme}`, async ({ browser }) => {
      test.setTimeout(300_000);
      const ctx = await newCtx(browser, { width: vp.width, height: vp.height, scheme });
      const page = await ctx.newPage();
      for (const [label, path] of [['login', '/login'], ['signup', '/signup'], ['forgot password', '/forgot-password'], ['terms', '/terms'], ['privacy', '/privacy'], ['design system', '/design'], ['join poster', '/join']] as const) {
        await page.goto(path);
        await audit(page, label);
      }
      await login(page);
      await audit(page, 'dashboard');
      for (const path of ['/activity', '/search', '/calendar', '/inbox', '/circles', '/teamups', '/events', '/safety']) {
        await page.goto(path);
        await expect(page.locator('h1').first()).toBeVisible();
        await audit(page, path);
      }
      await page.goto('/dashboard');
      await goTab(page, 'Find'); await audit(page, 'find');
      await goTab(page, 'Profile'); await audit(page, 'profile');
      await goTab(page, 'Map'); await audit(page, 'map');
      if ((await page.getByRole('switch', { name: 'Go live' }).getAttribute('aria-checked')) !== 'true') await page.getByRole('switch', { name: 'Go live' }).click();
      await expect(page.getByTestId('live-status')).toContainText('You are live', { timeout: 15_000 });
      await page.getByRole('button', { name: 'Show filters' }).click();
      await audit(page, 'map with filters');
      await openFromList(page, 'Ananya');
      await audit(page, 'map with person sheet');
      // person page, from the sheet's Profile link
      await page.getByTestId('person-sheet').getByRole('link', { name: 'Profile' }).click();
      await expect(page).toHaveURL(/\/u\//);
      await audit(page, 'person');
      await page.goto('/admin');
      await audit(page, 'admin (not a moderator)');
      await ctx.close();
    });
  }
}

/** Keyboard only: focus, toggle, consent, Tab to a pin, Enter opens the card, Esc closes it. */
test('keyboard-only run through the map flow', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 1024, height: 800 });
  const page = await ctx.newPage();
  await login(page);
  // make the consent screen appear again so the keyboard run covers it
  await parkApp(page);
  await page.evaluate(() => { const db = JSON.parse(localStorage.getItem('vl-demo-db-v2') ?? '{}'); for (const u of db.users) u.location_consent_at = null; for (const k of Object.keys(db.presence)) db.presence[k].is_live = false; localStorage.setItem('vl-demo-db-v2', JSON.stringify(db)); });
  await page.goto('/map'); // (client-side navigation is covered by the e2e matrix; this checks operation by keyboard)
  const sw = page.getByRole('switch', { name: 'Go live' });
  await expect(sw).toBeVisible();

  const active = () => page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    return { role: e?.getAttribute('role') ?? '', label: e?.getAttribute('aria-label') ?? '', title: e?.getAttribute('title') ?? '', cls: e?.className?.toString() ?? '', tag: e?.tagName ?? '' };
  });
  async function tabTo(pred: (a: Awaited<ReturnType<typeof active>>) => boolean, max = 60) {
    for (let i = 0; i < max; i++) { await page.keyboard.press('Tab'); if (pred(await active())) return; }
    throw new Error('element not reachable by Tab');
  }

  await tabTo((a) => a.role === 'switch' && a.label === 'Go live');
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog', { name: /share your location/i })).toBeVisible();
  // focus is inside the dialog; Tab reaches "I agree"
  await tabTo((a) => a.tag === 'BUTTON' && true, 6);
  for (let i = 0; i < 6; i++) { const t = await page.evaluate(() => document.activeElement?.textContent ?? ''); if (/I agree/.test(t)) break; await page.keyboard.press('Tab'); }
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('live-status')).toContainText('You are live', { timeout: 15_000 });

  // Tab to a person's pin (clusters zoom in on Enter)
  let opened = false;
  for (let i = 0; i < 80 && !opened; i++) {
    await page.keyboard.press('Tab');
    const a = await active();
    if (!a.cls.includes('leaflet-marker-icon') || a.title.startsWith('You')) continue;
    await page.keyboard.press('Enter');
    await page.waitForTimeout(700);
    opened = await page.getByTestId('person-sheet').isVisible();
  }
  expect(opened, 'a pin opened its card from the keyboard').toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('person-sheet')).toBeHidden();
  await ctx.close();
});
