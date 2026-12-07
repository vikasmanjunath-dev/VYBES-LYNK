import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login, newCtx, SCHEMES } from './helpers';

for (const scheme of SCHEMES) {
  test(`language switch changes main screens, sets html lang and sticks (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 780, scheme });
    const p = await ctx.newPage();
    await login(p, 'aarav.joshi1@college.edu');
    await p.goto('/profile');
    await expect(p.locator('html')).toHaveAttribute('lang', 'en');
    await p.getByRole('radio', { name: 'हिन्दी' }).click();
    await expect(p.locator('html')).toHaveAttribute('lang', 'hi');
    await expect(p.getByRole('navigation', { name: 'मुख्य' }).getByRole('link', { name: 'डैशबोर्ड' })).toBeVisible();
    await expect(p.getByRole('heading', { name: 'सूचनाएँ' })).toBeVisible();
    await p.reload();
    await expect(p.getByRole('heading', { name: 'सूचनाएँ' })).toBeVisible();
    await p.mouse.move(0, 0); await p.waitForTimeout(700);
    expect((await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    await p.goto('/find');
    await expect(p.getByRole('heading', { name: 'लोगों को खोजें' })).toBeVisible();
    await expect(p.getByLabel('नाम या USN से खोजें')).toBeVisible();
    await p.goto('/circles');
    await expect(p.getByRole('radio', { name: 'टीम-अप' })).toBeVisible();
    await expect(p.getByRole('button', { name: 'नया सर्कल' })).toBeVisible();
    await p.goto('/events');
    await expect(p.getByRole('button', { name: 'नया इवेंट' })).toBeVisible();
    await p.goto('/activity');
    await expect(p.getByRole('heading', { name: 'गतिविधि' })).toBeVisible();
    await expect(p.getByText('अभी कुछ नहीं')).toBeVisible();
    await p.goto('/profile');
    await p.getByRole('radio', { name: 'ಕನ್ನಡ' }).click();
    await p.getByRole('navigation', { name: 'ಮುಖ್ಯ' }).getByRole('link', { name: 'ನಕ್ಷೆ' }).click();
    await expect(p).toHaveURL(/\/map/);
    await p.goto('/profile');
    await p.getByRole('radio', { name: 'English' }).click();
    await expect(p.getByRole('heading', { name: 'Notifications' })).toBeVisible();
    await ctx.close();
  });
}

test('inbox follows the chosen language', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: `http://localhost:${process.env.PW_PORT ?? 4173}`, serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.addInitScript(() => localStorage.setItem('vl-lang', 'hi'));
  await p.goto('/login');
  await p.locator('input[type="email"]').fill('aarav.joshi1@college.edu');
  await p.locator('input[type="password"]').fill('Vybes@123');
  await p.locator('form button[type="submit"]').click();
  await expect(p).toHaveURL(/\/dashboard/);
  await p.goto('/inbox');
  await expect(p.locator('main h1')).toHaveText('इनबॉक्स');
  await ctx.close();
});
