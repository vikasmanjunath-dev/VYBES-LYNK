import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { revealPin } from './helpers';

// A campus centre inside the default boundary
const ON_CAMPUS = { latitude: 12.8251, longitude: 77.5151 };
const DEMO_PASSWORD = 'Vybes@123';

async function newContext(browser: import('@playwright/test').Browser): Promise<BrowserContext> {
  return browser.newContext({
    permissions: ['geolocation'],
    geolocation: ON_CAMPUS,
    serviceWorkers: 'block',
    viewport: { width: 412, height: 915 },
    baseURL: `http://localhost:${process.env.PW_PORT ?? 4173}`,
  });
}

async function login(page: Page, email: string, password = DEMO_PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('College email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test('sign up, go live, send a request, accept it', async ({ browser }) => {
  const context = await newContext(browser);
  const a = await context.newPage();

  // ---- 1. sign up (new student) ----
  await a.goto('/');
  await expect(a).toHaveURL(/\/login/);
  await a.getByRole('link', { name: 'Create an account' }).click();
  await a.getByLabel('Full name').fill('Tara Testwell');
  await a.getByLabel('College email').fill('tara.testwell@college.edu');
  await a.getByLabel('USN', { exact: true }).fill('1ms26cs901');
  await a.getByLabel('Branch').selectOption('CSE');
  await a.getByLabel('Course').selectOption('B.E.');
  await a.getByLabel('Year', { exact: true }).selectOption('2');
  await a.getByLabel('Age').fill('19');
  await a.getByLabel('Password').fill('Secret123');
  // the terms checkbox is required, and the age field is 18+
  await a.getByRole('button', { name: 'Sign up' }).click();
  await expect(a.getByText('Please accept the Terms and Privacy Policy.')).toBeVisible();
  await a.getByLabel('Age').fill('17');
  await a.getByRole('checkbox', { name: /I agree|I am 18/ }).check();
  await a.getByRole('button', { name: 'Sign up' }).click();
  await expect(a.getByText(/You must be 18 or older/)).toBeVisible();
  await a.getByLabel('Age').fill('19');
  await a.getByRole('button', { name: 'Sign up' }).click();
  await expect(a).toHaveURL(/\/dashboard/);
  await expect(a.getByRole('heading', { level: 1 })).toContainText('Tara');

  // ---- 2. go live on the map (consent first) ----
  await a.getByRole('link', { name: 'Map' }).first().click();
  await expect(a).toHaveURL(/\/map/);
  await expect(a.getByTestId('live-status')).toContainText('hidden'); // off by default
  await a.getByRole('switch', { name: 'Go live' }).click();
  const consent = a.getByRole('dialog', { name: /share your location/i });
  await expect(consent).toBeVisible();
  await expect(consent).toContainText('USN, email and phone are never on the map');
  await consent.getByRole('button', { name: /I agree/ }).click();
  await expect(a.getByTestId('live-status')).toContainText('You are live', { timeout: 15_000 });
  await expect(a.getByTestId('pin-me')).toBeVisible();

  // other live students are on the map; the pin card never leaks private fields
  await expect(a.getByTestId('map-count')).not.toContainText('0 active');
  await (await revealPin(a, 'pin-other')).click({ force: true });
  const sheet = a.getByTestId('person-sheet');
  await expect(sheet).toBeVisible();
  const sheetText = (await sheet.innerText()).toLowerCase();
  expect(sheetText).not.toMatch(/1ms\d\d/);
  expect(sheetText).not.toContain('@college.edu');
  expect(sheetText).not.toMatch(/\+?\d[\d ()-]{8,}/);
  await expect(sheet.getByRole('button', { name: /send request/i })).toBeVisible();
  await sheet.getByRole('button', { name: /^more actions for /i }).click();   // Block / Report live in the overflow menu (A-02)
  await expect(a.getByRole('menuitem', { name: /^block /i })).toBeVisible();
  await expect(a.getByRole('menuitem', { name: /^report /i })).toBeVisible();
  await a.keyboard.press('Escape');

  // ---- 3. send a request from Find ----
  await a.getByRole('link', { name: 'Find' }).first().click();
  await a.getByLabel('Search by name or USN').fill('Aarav');
  const card = a.getByTestId('person-card').filter({ hasText: 'Aarav Joshi' });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: /connect with aarav/i }).click();
  await expect(card.getByTestId('status-pending')).toBeVisible();

  // ---- 4. Aarav (second tab, same browser) sees it in real time and accepts ----
  const b = await context.newPage();
  await login(b, 'aarav.joshi1@college.edu');
  await expect(b.getByTestId('pending-list')).toContainText('Tara Testwell');
  await expect(b.getByTestId('request-badge')).toHaveText('1');
  await b.getByRole('button', { name: 'Accept request from Tara Testwell' }).click();
  await expect(b.getByTestId('connections-list')).toContainText('Tara Testwell');

  // ---- 5. Tara is told, and now sees Aarav as a connection ----
  await expect(a.getByText('Aarav Joshi accepted your request')).toBeVisible({ timeout: 15_000 });
  await a.getByRole('link', { name: 'Dashboard' }).first().click();
  await expect(a.getByTestId('connections-list')).toContainText('Aarav Joshi');
  await a.getByRole('link', { name: 'Map' }).first().click();
  await expect(await revealPin(a, 'pin-friend')).toBeVisible();

  // ---- 6. chat between the two connections ----
  await a.getByRole('link', { name: 'Dashboard' }).first().click();
  await a.getByRole('link', { name: /^Message Aarav Joshi/ }).click();
  await expect(a.getByTestId('chat-title')).toHaveText('Aarav Joshi');
  await a.getByLabel('Message', { exact: true }).fill('Hey Aarav, coffee at the canteen?');
  await a.getByRole('button', { name: 'Send' }).click();
  await expect(a.getByTestId('messages')).toContainText('coffee at the canteen');
  await expect(b.getByTestId('unread-badge')).toHaveText('1', { timeout: 15_000 });
  await b.getByRole('link', { name: /^Message Tara Testwell/ }).click();
  await expect(b.getByTestId('messages')).toContainText('coffee at the canteen');
  await b.getByLabel('Message', { exact: true }).fill('Yes! 5pm?');
  await b.getByRole('button', { name: 'Send' }).click();
  await expect(a.getByTestId('messages')).toContainText('Yes! 5pm?', { timeout: 15_000 });
  await a.waitForTimeout(800);   // contrast is meaningless while the new bubble is still fading in
  const axe = await new AxeBuilder({ page: a }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id), 'chat page a11y').toEqual([]);

  await context.close();
});

test('decline, block and report keep people apart', async ({ browser }) => {
  const context = await newContext(browser);
  const a = await context.newPage();
  await login(a, 'ananya.kulkarni2@college.edu');

  // Ananya requests Karthik; Karthik declines; Ananya is held back by the cooldown
  await a.getByRole('link', { name: 'Find' }).first().click();
  await a.getByLabel('Search by name or USN').fill('Karthik');
  await expect(a.getByTestId('result-count')).toHaveText(/^1 person/); // wait for the debounced search
  const target = a.getByTestId('person-card').first();
  const targetName = (await target.getAttribute('aria-label')) ?? '';
  await target.getByRole('button', { name: /^connect with/i }).click();
  await expect(target.getByTestId('status-pending')).toBeVisible();

  const b = await context.newPage();
  await b.goto('/login');
  const targetEmail = await b.evaluate(async (name) => {
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2') ?? '{}');
    return db.users.find((u: { full_name: string }) => u.full_name === name)?.email as string;
  }, targetName);
  await login(b, targetEmail);
  await b.getByRole('button', { name: /^decline request from/i }).click();
  await expect(b.getByTestId('pending-list')).toHaveCount(0);

  await expect(target.getByRole('button', { name: 'Try again later' })).toBeVisible({ timeout: 15_000 });

  // Block removes them from Find; the blocked list lets Ananya undo it
  await target.getByRole('button', { name: /^more actions for /i }).click();
  await a.getByRole('menuitem', { name: /^block /i }).click();
  await a.getByRole('dialog').getByRole('button', { name: 'Block' }).click();
  await expect(a.getByTestId('person-card').filter({ hasText: targetName })).toHaveCount(0);
  await a.getByRole('link', { name: 'Profile' }).first().click();
  await expect(a.getByRole('button', { name: `Unblock ${targetName}` })).toBeVisible();
  await a.getByRole('button', { name: `Unblock ${targetName}` }).click();
  await expect(a.getByRole('button', { name: `Unblock ${targetName}` })).toHaveCount(0);

  // Report from a profile page
  await a.getByRole('link', { name: 'Find' }).first().click();
  await a.getByLabel('Search by name or USN').fill('Karthik');
  await expect(a.getByTestId('result-count')).toHaveText(/^1 person/);
  await a.getByTestId('person-card').first().getByRole('button', { name: /^more actions for /i }).click();
  await a.getByRole('menuitem', { name: /^report /i }).click();
  await a.getByRole('dialog').getByRole('button', { name: 'Send report' }).click();
  await expect(a.getByText('Report sent')).toBeVisible();

  await context.close();
});

test('terms and privacy pages are public, and a moderator can suspend a reported student', async ({ browser }) => {
  const context = await newContext(browser);
  const guest = await context.newPage();
  await guest.goto('/terms');
  await expect(guest.getByRole('heading', { name: 'Terms of Use' })).toBeVisible();
  await guest.goto('/privacy');
  await expect(guest.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible();
  await guest.close();

  // Ananya reports Karthik from his profile
  const a = await context.newPage();
  await login(a, 'ananya.kulkarni2@college.edu');
  await a.getByRole('link', { name: 'Find' }).first().click();
  await a.getByLabel('Search by name or USN').fill('Karthik');
  await expect(a.getByTestId('result-count')).toHaveText(/^1 person/);
  const card = a.getByTestId('person-card').first();
  const name = (await card.getAttribute('aria-label')) ?? '';
  await card.getByRole('button', { name: /^more actions for /i }).click();
  await a.getByRole('menuitem', { name: /^report /i }).click();
  await a.getByRole('dialog').getByRole('button', { name: 'Send report' }).click();
  await expect(a.getByText('Report sent')).toBeVisible();

  // a normal student cannot open the moderation page
  await a.goto('/admin');
  await expect(a.getByText('Admins only')).toBeVisible();

  // the moderator suspends the reported student
  const mod = await context.newPage();
  await login(mod, 'admin@college.edu');
  await mod.getByRole('link', { name: 'Profile' }).first().click();
  await mod.getByRole('link', { name: 'Moderation' }).click();
  await expect(mod.getByTestId('reports')).toContainText(name);
  await expect(mod.getByTestId('reports')).toContainText('waiting under 1 h');
  await expect(mod.getByTestId('queue-summary')).toContainText('0 waiting over 24 h');
  await mod.getByRole('button', { name: `Suspend ${name}` }).click();
  await mod.getByRole('dialog').getByRole('button', { name: 'Suspend' }).click();
  await expect(mod.getByText('No open reports.')).toBeVisible();

  // the reported student now sees the suspended screen, and is hidden from search
  const email = await mod.evaluate((n) => {
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2') ?? '{}');
    return db.users.find((u: { full_name: string }) => u.full_name === n)?.email as string;
  }, name);
  const k = await context.newPage();
  await login(k, email);
  await expect(k.getByTestId('restricted')).toContainText('suspended');
  // a suspension does not take away the right to a copy of your data or to leave
  await expect(k.getByRole('button', { name: 'Download my data' })).toBeVisible();
  await expect(k.getByRole('button', { name: 'Delete my account' })).toBeVisible();
  await a.goto('/find');
  await a.getByLabel('Search by name or USN').fill('Karthik');
  await expect(a.getByText('No one matches')).toBeVisible();
  await expect(a.getByTestId('person-card')).toHaveCount(0);

  await context.close();
});
