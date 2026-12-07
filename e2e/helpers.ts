import { expect, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';

export const ON_CAMPUS = { latitude: 12.8251, longitude: 77.5151 };
export const DEMO_PASSWORD = 'Vybes@123';
export const VIEWPORTS = [
  { name: 'phone-390x844', width: 390, height: 844 },
  { name: 'tablet-768x1024', width: 768, height: 1024 },
  { name: 'desktop-1440x900', width: 1440, height: 900 },
] as const;
export const SCHEMES = ['light', 'dark'] as const;

// a flat tile so screenshots and timings don't depend on the network
const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGN48fIhVsQwtCQAaHWsgeR/k14AAAAASUVORK5CYII=', 'base64');

export async function newCtx(browser: Browser, opts: { width: number; height: number; scheme?: 'light' | 'dark'; reducedMotion?: boolean }): Promise<BrowserContext> {
  const ctx = await browser.newContext({
    viewport: { width: opts.width, height: opts.height },
    colorScheme: opts.scheme ?? 'light',
    reducedMotion: opts.reducedMotion ? 'reduce' : 'no-preference',
    permissions: ['geolocation'], geolocation: ON_CAMPUS,
    serviceWorkers: 'block', baseURL: `http://localhost:${process.env.PW_PORT ?? 4173}`,
    locale: 'en-IN', timezoneId: 'Asia/Kolkata',
  });
  await ctx.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ contentType: 'image/png', body: TILE }));
  return ctx;
}

export async function login(page: Page, email = 'aarav.joshi1@college.edu') {
  await page.goto('/login');
  await page.getByLabel('College email').fill(email);
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

/** Navigate with the real nav (tab bar on phones, side rail on wide screens). */
export async function goTab(page: Page, name: 'Dashboard' | 'Find' | 'Map' | 'Profile') {
  await page.getByRole('link', { name }).first().click();
  await expect(page).toHaveURL(new RegExp('/' + name.toLowerCase()));
}

/** Pins cluster below zoom 17: tap clusters until a pin with this test id is on screen. */
export async function revealPin(page: Page, testid: string): Promise<Locator> {
  const pin = page.getByTestId(testid).first();
  for (let i = 0; i < 24; i++) {
    if (await pin.isVisible().catch(() => false)) return pin;
    const clusters = page.getByTestId('pin-cluster');
    const n = await clusters.count();
    // nothing to open, or we keep zooming into the wrong place: go back to the whole campus and try again
    if (!n || i % 6 === 5) {
      await page.getByRole('button', { name: 'Show whole campus' }).click({ force: true }).catch(() => undefined);
      await page.waitForTimeout(900);
      if (!n) continue;
    }
    await clusters.nth(i % n).click({ force: true }); // rotate through clusters: the one holding the pin is not always the first
    await page.waitForTimeout(800);
  }
  return pin;
}

/** Open someone's card through the people list (the keyboard / screen-reader alternative to the map). */
export async function openFromList(page: Page, name: string) {
  await page.getByRole('button', { name: 'Map layers' }).click();
  await page.getByRole('button', { name: /People list/ }).click();
  await page.getByTestId('people-list').getByRole('button', { name: new RegExp(name) }).click();
  await expect(page.getByTestId('person-sheet')).toBeVisible();
}
