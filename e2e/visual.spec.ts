import { expect, test, type Page } from '@playwright/test';
import { goTab, login, newCtx, openFromList } from './helpers';

/** Visual snapshots of each screen in light, dark and reduced-motion (390x844). Baselines live in e2e/visual.spec.ts-snapshots. */
const MODES = [
  { name: 'light', scheme: 'light', reducedMotion: false },
  { name: 'dark', scheme: 'dark', reducedMotion: false },
  { name: 'reduced-motion', scheme: 'light', reducedMotion: true },
] as const;

async function shot(page: Page, name: string, full = false, settle = 900, maskMap = false) {
  await page.waitForTimeout(settle); // route transition, list stagger, pin drop-in
  await expect(page).toHaveScreenshot(`${name}.png`, { animations: 'disabled', caret: 'hide', fullPage: full, maxDiffPixelRatio: 0.015, mask: [...(maskMap ? [page.getByTestId('campus-map')] : []), page.getByTestId('badges')] }); // badges show a month-dependent date
}

for (const mode of MODES) {
  test(`visual snapshots - ${mode.name}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const ctx = await newCtx(browser, { width: 390, height: 844, scheme: mode.scheme, reducedMotion: mode.reducedMotion });
    const page = await ctx.newPage();
    // Demo people random-walk every 20 s and strangers see a ~100 m grid, so one step can move a pin a whole cell: seed the PRNG so snapshots are repeatable.
    await page.addInitScript(() => { let a = 0x9e3779b9; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
    await page.clock.install({ time: new Date('2026-11-10T10:00:00+05:30') }); // stable greeting and "last seen"
    for (const [name, path] of [['login', '/login'], ['signup', '/signup'], ['forgot-password', '/forgot-password'], ['terms', '/terms'], ['design', '/design']] as const) {
      await page.goto(path);
      await shot(page, `${name}-${mode.name}`, name === 'design');
    }
    await login(page);
    await shot(page, `dashboard-${mode.name}`);
    await goTab(page, 'Find'); await shot(page, `find-${mode.name}`);
    await goTab(page, 'Profile'); await shot(page, `profile-${mode.name}`);
    await goTab(page, 'Map');
    await expect(page.getByTestId('map-count')).not.toContainText('0 active'); // pins arrive from the first fetch
    await shot(page, `map-${mode.name}`, false, 2500); // clustering and the camera keep settling for a moment under load
    await openFromList(page, 'Ananya');
    await shot(page, `map-sheet-${mode.name}`, false, 2500, true); // the camera position after flyTo varies by a few px, so the map itself is masked; the sheet is compared
    await page.getByTestId('person-sheet').getByRole('link', { name: 'Profile' }).click();
    await expect(page).toHaveURL(/\/u\//);
    await shot(page, `person-${mode.name}`);
    await ctx.close();
  });
}
