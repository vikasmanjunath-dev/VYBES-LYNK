import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login, newCtx, SCHEMES } from './helpers';

const local = (offsetH: number) => {
  const d = new Date(Date.now() + offsetH * 3600_000); const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

for (const scheme of SCHEMES) {
  test(`dashboard shows "Happening soon" only for events I am going to within 3 hours (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 780, scheme });
    const a = await ctx.newPage();
    await login(a, 'ananya.kulkarni2@college.edu');
    for (const [title, hrs] of [['Soon quiz night', 1], ['Far away fest', 30]] as const) {
      await a.goto('/events');
      await a.getByRole('button', { name: 'New event' }).click();
      const dlg = a.getByRole('dialog', { name: 'New event' });
      await dlg.getByLabel(/^Title/).fill(title);
      await dlg.getByLabel('Category').selectOption('cultural');
      await dlg.getByLabel(/^Starts/).fill(local(hrs));
      await dlg.getByLabel('Venue (optional)').fill('Seminar hall');
      await dlg.getByRole('button', { name: 'Post event' }).click();
      await expect(dlg).toBeHidden();
    }
    const b = await ctx.newPage();
    await login(b, 'aarav.joshi1@college.edu');
    await b.goto('/dashboard');
    await expect(b.getByRole('heading', { name: 'Happening soon' })).toHaveCount(0);
    await b.goto('/events');
    for (const t of ['Soon quiz night', 'Far away fest']) {
      await b.getByLabel('Search events').fill(t);
      await b.getByRole('link', { name: new RegExp(t) }).first().click();
      await b.getByRole('button', { name: 'Going', exact: true }).click();
      await expect(b.getByRole('button', { name: /Going/ }).first()).toBeVisible();
      await b.waitForTimeout(800);   // let the RSVP be saved before leaving the page
      await b.goto('/events');
    }
    await b.goto('/dashboard');
    const card = b.getByRole('region', { name: 'Happening soon' });
    await expect(card).toContainText('Soon quiz night');
    expect((await b.getByRole('region', { name: 'Happening soon' }).getByRole('link', { name: 'My calendar' }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(card).toContainText(/in (5\d|[1-9]\d?) min|in 1 h/);
    await expect(card).not.toContainText('Far away fest');
    await b.mouse.move(0, 0); await b.waitForTimeout(800);
    const bad = (await new AxeBuilder({ page: b }).include('#soon-heading').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(bad.map((v) => v.id)).toEqual([]);
    await card.getByRole('link', { name: /Soon quiz night/ }).click();
    await expect(b).toHaveURL(/\/events\//);
    await ctx.close();
  });
}
