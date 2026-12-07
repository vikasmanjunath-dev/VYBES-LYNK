import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login, newCtx, SCHEMES } from './helpers';

for (const scheme of SCHEMES) {
  test(`meet-up safety share composes a note, refuses contact details, shares only text (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 780, scheme });
    const a = await ctx.newPage();
    await login(a, 'ananya.kulkarni2@college.edu');
    await a.getByRole('link', { name: 'Find' }).first().click();
    await a.getByLabel('Search by name or USN').fill('Aarav');
    const card = a.getByTestId('person-card').filter({ hasText: 'Aarav Joshi' });
    await card.getByRole('button', { name: /connect with aarav/i }).click();
    await expect(card.getByTestId('status-pending')).toBeVisible();
    const b = await ctx.newPage();
    await login(b, 'aarav.joshi1@college.edu');
    await b.getByRole('button', { name: 'Accept request from Ananya Kulkarni' }).click();
    await expect(b.getByTestId('connections-list')).toContainText('Ananya');

    await a.getByRole('link', { name: 'Dashboard' }).first().click();
    await a.getByRole('link', { name: /^Message Aarav Joshi/ }).click();
    await a.evaluate(() => { (window as unknown as { __shared: string[] }).__shared = []; navigator.share = (d) => { (window as unknown as { __shared: string[] }).__shared.push(String(d?.text)); return Promise.resolve(); }; });
    await a.getByRole('button', { name: 'Share this meet-up' }).click();
    const dlg = a.getByRole('dialog', { name: 'Share this meet-up' });
    await expect(dlg.getByRole('button', { name: 'Share note' })).toBeDisabled();
    await dlg.getByLabel('Where are you meeting?').fill('call 9876543210');
    await dlg.getByLabel('Where are you meeting?').blur();
    await expect(dlg.getByText('Please leave out links, handles and phone numbers.')).toBeVisible();
    await dlg.getByLabel('Where are you meeting?').fill('Library cafe');
    await dlg.getByRole('radio', { name: '1 hour' }).click();
    const preview = dlg.getByTestId('meetup-preview');
    await expect(preview).toContainText('meeting Aarav (met through Vybes Lynk) at Library cafe');
    await expect(preview).not.toContainText('Joshi');
    await a.mouse.move(0, 0); await a.waitForTimeout(700);
    await expect(async () => expect((await new AxeBuilder({ page: a }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])).toPass({ timeout: 15_000 });   // the dialog may still be fading in on a busy machine
    await dlg.getByRole('button', { name: 'Share note' }).click();
    await expect.poll(() => a.evaluate(() => (window as unknown as { __shared: string[] }).__shared.length)).toBe(1);
    const sent = await a.evaluate(() => (window as unknown as { __shared: string[] }).__shared[0]!);
    expect(sent).toContain('please call me');
    expect(sent).not.toMatch(/1[A-Z]{2}\d{2}|@|Joshi/);
    await ctx.close();
  });
}
