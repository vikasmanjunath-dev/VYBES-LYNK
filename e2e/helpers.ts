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
  // count() does not wait: let the first pins arrive before deciding there is nothing to open
  await expect(page.getByTestId('pin-cluster').or(pin).first()).toBeVisible();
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

/** Leave the app before editing its demo database: the running app saves its in-memory copy and would overwrite the edit. */
export async function parkApp(page: Page) {
  await page.goto('/favicon.svg');
}

/** Effective size of every visible control: its own box, or the 44 px box that `.hit44` adds with ::after. Exemptions: inline links in prose, sr-only controls, the sign-up checkboxes. */
export async function sizes(page: Page) {
  return page.evaluate(() => {
    const out: { label: string; w: number; h: number }[] = [];
    const sel = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=switch], [role=checkbox], [role=tab]';
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || st.display === 'none') continue;
      if (el.classList.contains('sr-only') || el.closest('.sr-only') || (r.width <= 1 && r.height <= 1)) continue; // visually hidden (skip link, screen-reader list)
      if (el.closest('[data-testid="terms-hit"], [data-testid="no-usn-hit"]')) continue; // asserted separately through its 44 px wrapper
      if (el.closest('[aria-hidden="true"], .leaflet-control-attribution')) continue;
      if (el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.parentElement?.textContent?.trim() !== el.textContent?.trim()) continue; // inline links in prose are exempt (WCAG 2.5.8)
      let w = r.width, h = r.height;
      const host = el.classList.contains('hit44') ? el : el.closest<HTMLElement>('.hit44');
      if (host) {
        const a = getComputedStyle(host, '::after');
        w = Math.max(w, parseFloat(a.width) || 0); h = Math.max(h, parseFloat(a.height) || 0);
      }
      out.push({ label: (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40), w: Math.round(w), h: Math.round(h) });
    }
    return out;
  });
}

/** Keyboard only: Enter on `trigger` opens a dialog; focus enters it, Tab and Shift+Tab stay inside, Escape closes it and focus lands on `back`. */
export async function keyboardDialog(p: Page, trigger: Locator, back: Locator = trigger) {
  await trigger.focus();
  await p.keyboard.press('Enter');
  const dialog = p.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const inside = () => dialog.evaluate((d) => d.contains(document.activeElement));
  expect(await inside(), 'focus enters the dialog').toBe(true);
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 8; i++) {
      await p.keyboard.press(key);
      expect(await inside(), `${key} stays in the dialog`).toBe(true);
    }
  }
  await p.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(back, 'focus returns to the opener').toBeFocused();
}
