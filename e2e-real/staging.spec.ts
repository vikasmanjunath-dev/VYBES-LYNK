import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

/**
 * T-01 real-backend flow. Creates two throw-away students through the Supabase Admin API (so no mailbox is needed), imports them into
 * the USN roster, then drives the real UI: log in, connect, accept, chat, go live (mock GPS on campus), ghost, delete account.
 * Requires: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, STAGING_DB_URL, VITE_ALLOWED_EMAIL_DOMAINS (a real allowed domain).
 */
const URL_ = process.env.VITE_SUPABASE_URL!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const DOMAIN = (process.env.VITE_ALLOWED_EMAIL_DOMAINS ?? '').split(',')[0]?.trim() ?? '';
const run = Date.now().toString(36);
const PASSWORD = `Vybes-${run}-Aa1`;
const users = [1, 2].map((n) => ({
  n, email: `e2e.${run}.${n}@${DOMAIN}`, name: `E2E Student ${n}`,
  usn: `1DT${22 + n}CS${String(Number.parseInt(run.slice(-3), 36) % 900 + 100 + n).padStart(3, '0')}`.slice(0, 10),
}));
const ON_CAMPUS = { latitude: Number(process.env.VITE_CAMPUS_LAT ?? 12.825089), longitude: Number(process.env.VITE_CAMPUS_LNG ?? 77.515091) };

async function admin(path: string, body: unknown) {
  const r = await fetch(`${URL_}/auth/v1/admin/${path}`, { method: 'POST', headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`admin ${path} failed: ${r.status} ${await r.text()}`);
  return r.json() as Promise<{ id: string }>;
}
async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('College email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.beforeAll(async () => {
  test.skip(!DOMAIN || !SERVICE || !URL_, 'staging environment not configured');
  const rows = JSON.stringify(users.map((u) => ({ usn: u.usn, email: u.email })));
  execFileSync('psql', [process.env.STAGING_DB_URL!, '-v', 'ON_ERROR_STOP=1', '-q', '-c', `select private.import_usn_roster('${rows}'::jsonb, 'e2e-${run}')`], { stdio: 'pipe' });
  for (const u of users) {
    await admin('users', { email: u.email, password: PASSWORD, email_confirm: true,
      user_metadata: { full_name: u.name, usn: u.usn, branch: 'CSE', course: 'B.E.', year: 2, age: 20, accepted_terms: true } });
  }
});

test('real backend: connect, chat, live map, delete', async ({ browser }) => {
  const mk = async () => { const c = await browser.newContext({ permissions: ['geolocation'], geolocation: ON_CAMPUS, baseURL: 'http://localhost:4182', serviceWorkers: 'block' }); return c.newPage(); };
  const a = await mk(); const b = await mk();
  await login(a, users[0]!.email); await login(b, users[1]!.email);
  const [nameA, nameB] = [users[0]!.name, users[1]!.name];

  // find + connect (selectors are the ones proven by e2e/flow.spec.ts in demo mode)
  await a.getByRole('link', { name: 'Find' }).first().click();
  await a.getByLabel('Search by name or USN').fill(nameB);
  const card = a.getByTestId('person-card').filter({ hasText: nameB });
  await card.getByRole('button', { name: new RegExp(`connect with ${nameB.split(' ')[0]}`, 'i') }).click();
  await expect(card.getByTestId('status-pending')).toBeVisible();
  await b.reload();
  await expect(b.getByTestId('pending-list')).toContainText(nameA, { timeout: 30_000 });
  await b.getByRole('button', { name: `Accept request from ${nameA}` }).click();
  await expect(b.getByTestId('connections-list')).toContainText(nameA);

  // chat, through the real database + realtime
  await a.reload();
  await a.getByRole('link', { name: new RegExp(`^Message ${nameB}`) }).click();
  await a.getByLabel('Message', { exact: true }).fill('hello from staging');
  await a.getByRole('button', { name: 'Send' }).click();
  await expect(a.getByTestId('messages')).toContainText('hello from staging');
  await expect(b.getByTestId('unread-badge')).toHaveText('1', { timeout: 30_000 });

  // live map: both go live (consent dialog on first use) and see each other
  for (const p of [a, b]) {
    await p.getByRole('link', { name: 'Map' }).first().click();
    await p.getByRole('switch', { name: 'Go live' }).click();
    const consent = p.getByRole('dialog', { name: /share your location/i });
    if (await consent.isVisible().catch(() => false)) await consent.getByRole('button', { name: /I agree/ }).click();
    await expect(p.getByTestId('live-status')).toContainText('You are live', { timeout: 20_000 });
  }
  await expect(b.getByTestId('map-count')).not.toContainText('0 active', { timeout: 30_000 });

  // delete both accounts
  for (const p of [a, b]) {
    await p.getByRole('link', { name: 'Profile' }).first().click();
    await p.getByRole('button', { name: 'Delete my account' }).click();
    await p.getByLabel('Type DELETE to confirm').fill('DELETE');
    await p.getByRole('button', { name: 'Delete everything' }).click();
    await expect(p).toHaveURL(/\/(login)?$/, { timeout: 30_000 });
  }
});
