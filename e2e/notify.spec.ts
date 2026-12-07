import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login, newCtx, SCHEMES } from './helpers';

for (const scheme of SCHEMES) {
  test(`pop-up types can be switched off per kind and the choice sticks (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 780, scheme });
    const p = await ctx.newPage();
    await login(p, 'aarav.joshi1@college.edu');
    await p.goto('/profile');
    const grp = p.getByRole('group', { name: 'Pop-up types' });
    const msgs = grp.getByRole('switch', { name: 'New messages' });
    await expect(msgs).toBeChecked();
    await msgs.click();
    await expect(msgs).not.toBeChecked();
    await expect(grp.getByRole('switch', { name: 'Connection requests' })).toBeChecked();
    await p.reload();
    await expect(p.getByRole('group', { name: 'Pop-up types' }).getByRole('switch', { name: 'New messages' })).not.toBeChecked();
    await p.mouse.move(0, 0); await p.waitForTimeout(700);
    const bad = (await new AxeBuilder({ page: p }).include('#notifications-heading').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(bad.map((v) => v.id)).toEqual([]);
    await ctx.close();
  });
}
