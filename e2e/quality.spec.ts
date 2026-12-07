import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ON_CAMPUS = { latitude: 12.8251, longitude: 77.5151 };

async function loginAs(page: Page) {
  await page.goto('/login');
  await page.getByLabel('College email').fill('aarav.joshi1@college.edu');
  await page.getByLabel('Password').fill('Vybes@123');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

const ROUTES = [
  { name: 'dashboard', path: '/dashboard' },
  { name: 'find', path: '/find' },
  { name: 'map', path: '/map' },
  { name: 'profile', path: '/profile' },
];

for (const scheme of ['light', 'dark'] as const) {
  test(`360px phone: no horizontal scroll + no serious accessibility violations (${scheme})`, async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: 360, height: 740 }, colorScheme: scheme, serviceWorkers: 'block',
      permissions: ['geolocation'], geolocation: ON_CAMPUS, baseURL: `http://localhost:${process.env.PW_PORT ?? 4173}`,
    });
    const page = await ctx.newPage();

    const audit = async (label: string) => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${label}: horizontal overflow`).toBeLessThanOrEqual(0);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        // map tiles/Leaflet internals are third-party; our own overlays and pins stay in scope
        .exclude('.leaflet-control-attribution')
        .analyze();
      const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), `${label}`).toEqual([]);
    };

    await page.goto('/login');
    await audit('login');
    await page.goto('/signup');
    await audit('signup');
    await page.goto('/terms');
    await audit('terms');
    await page.goto('/privacy');
    await audit('privacy');
    await loginAs(page);
    for (const r of ROUTES) {
      await page.getByRole('link', { name: r.name === 'dashboard' ? 'Dashboard' : r.name[0]!.toUpperCase() + r.name.slice(1) }).first().click();
      await expect(page).toHaveURL(new RegExp(r.path));
      await page.waitForTimeout(900); // let lists / map settle
      await audit(r.name);
    }
    await page.goto('/admin');
    await expect(page.getByText('Admins only')).toBeVisible();
    await audit('admin (not a moderator)');
    await ctx.close();
  });
}
