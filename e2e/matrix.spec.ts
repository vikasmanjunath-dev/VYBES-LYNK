import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { goTab, login, newCtx, openFromList, SCHEMES, VIEWPORTS } from './helpers';

/** Sign up -> go live -> a second student sees my pin -> sends a request -> I accept -> both show Connected. */
for (const vp of VIEWPORTS) {
  for (const scheme of SCHEMES) {
    test(`${vp.name} ${scheme}: sign up, go live, second user sees pin, request, accept, both Connected`, async ({ browser }) => {
      const ctx = await newCtx(browser, { width: vp.width, height: vp.height, scheme });

      // 1. Tara signs up and goes live
      const a = await ctx.newPage();
      await a.goto('/signup');
      await a.getByLabel('Full name').fill('Tara Testwell');
      await a.getByLabel('College email').fill('tara.testwell@college.edu');
      await a.getByLabel('USN', { exact: true }).fill('1ms26cs901');
      await a.getByLabel('Branch').selectOption('CSE');
      await a.getByLabel('Course').selectOption('B.E.');
      await a.getByLabel('Year', { exact: true }).selectOption('2');
      await a.getByLabel('Age').fill('19');
      await a.getByLabel('Password').fill('Secret123');
      await a.getByRole('checkbox', { name: /I agree|I am 18/ }).check();
      await a.getByRole('button', { name: 'Sign up' }).click();
      await expect(a).toHaveURL(/\/dashboard/);
      await goTab(a, 'Map');
      await expect(a.getByTestId('live-status')).toContainText('hidden'); // off by default
      await a.getByRole('switch', { name: 'Go live' }).click();
      const consent = a.getByRole('dialog', { name: /share your location/i });
      await expect(consent).toBeVisible(); // consent screen on first use
      await consent.getByRole('button', { name: /I agree/ }).click();
      await expect(a.getByTestId('live-status')).toContainText('You are live', { timeout: 15_000 });
      await expect(a.getByTestId('pin-me')).toBeVisible();

      // 2. Aarav (second user) sees Tara's pin and sends a request from the card
      const b = await ctx.newPage();
      await login(b);
      await goTab(b, 'Map');
      await expect(b.getByTestId('map-count')).not.toContainText('0 active');
      // Default privacy: a new student is visible to connections only, so a stranger must not see her yet.
      await expect(b.getByTestId('people-list-sr')).toBeAttached();
      await expect(b.getByTestId('people-list-sr')).not.toContainText('Tara Testwell');
      // She opts in to 'Everyone (approx.)' on her profile; Aarav re-opens the map (fresh snapshot) and now sees her.
      await goTab(a, 'Profile');
      await a.getByRole('radio', { name: 'Everyone (approx.)' }).click();
      await expect(a.getByRole('radio', { name: 'Everyone (approx.)' })).toBeChecked();
      await goTab(b, 'Dashboard');
      await goTab(b, 'Map');
      await expect(b.getByTestId('people-list-sr')).toContainText('Tara Testwell', { timeout: 15_000 }); // she is on the map
      await openFromList(b, 'Tara Testwell');
      await expect(b.locator('[data-testid^="pin-"]:not([data-testid="pin-cluster"])').first()).toBeVisible();
      const card = b.getByTestId('person-sheet');
      const cardText = (await card.innerText()).toLowerCase();
      expect(cardText).not.toMatch(/1ms\d\d/); // never the USN
      expect(cardText).not.toContain('@college.edu');
      await card.getByRole('button', { name: /send request/i }).click();
      await expect(card.getByTestId('status-pending')).toHaveText(/Requested/);

      // 3. Tara is notified and accepts on her dashboard
      await goTab(a, 'Dashboard');
      await expect(a.getByTestId('pending-list')).toContainText('Aarav Joshi');
      await a.getByRole('button', { name: 'Accept request from Aarav Joshi' }).click();

      // 4. both show Connected
      await expect(a.getByTestId('connections-list')).toContainText('Aarav Joshi');
      await expect(card.getByTestId('status-connected')).toBeVisible({ timeout: 20_000 });
      await goTab(b, 'Dashboard');
      await expect(b.getByTestId('connections-list')).toContainText('Tara Testwell');

      await expect(b.getByRole('status', { name: 'Loading' })).toHaveCount(0); // every section has loaded
      await b.waitForTimeout(600); // let the route transition and card fade-ins settle so contrast is measured at rest
      await b.waitForFunction(() => [...document.querySelectorAll('.touch-none')].every((el) => getComputedStyle(el).opacity === '1')); // a toast that is still fading in would fail contrast
      const axe = await new AxeBuilder({ page: b }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
      await ctx.close();
    });
  }
}
