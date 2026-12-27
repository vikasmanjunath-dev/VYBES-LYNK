import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { sizes } from './audit';
import { login, newCtx } from './helpers';

/** Every student tool: opens, passes axe in dark at the largest text, fits 320 px with 44 px controls in Kannada. */
for (const mode of ['axe en', 'kn'] as const) {
  test(`student tools: ${mode}`, async ({ browser }) => {
    test.setTimeout(600_000);
    const ctx = await newCtx(browser, { width: 320, height: 700, scheme: 'dark', reducedMotion: true });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
    await login(page);
    const scan = mode === 'axe en';
    await page.evaluate(([l, z]) => { localStorage.setItem('vl-lang', l!); localStorage.setItem('vl-theme', 'dark'); localStorage.setItem('vl-textsize', z!); }, [scan ? 'en' : 'kn', scan ? 'xlarge' : 'default']);
    await page.goto('/tools');
    const links = page.locator('main a[href^="/tools/"]');
    await expect(links.first()).toBeVisible();
    const paths = ['/tools', ...new Set(await links.evaluateAll((a) => a.map((x) => x.getAttribute('href')!)))];
    expect(paths.length, 'tools listed').toBeGreaterThan(40);
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator('main h1').first()).toBeVisible();
      await page.waitForTimeout(500);
      if (scan) {
        const r = await new AxeBuilder({ page }).analyze();
        expect.soft(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`), `${path}: axe`).toEqual([]);
      } else {
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${path}: overflow`).toBeLessThanOrEqual(0);
        for (const box of await page.getByTestId('tick-hit').all()) { const b = (await box.boundingBox())!; expect.soft(Math.min(b.width, b.height), `${path}: checkbox target`).toBeGreaterThanOrEqual(44); }
        expect.soft((await sizes(page)).filter((s) => s.w < 44 || s.h < 44).map((s) => `${s.label} ${s.w}x${s.h}`), `${path}: under 44 px`).toEqual([]);
      }
    }
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
