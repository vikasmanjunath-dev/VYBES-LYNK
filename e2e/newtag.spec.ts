import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { login, newCtx, SCHEMES } from './helpers';

for (const scheme of SCHEMES) {
  test(`new tag: freshly posted events, circles and team-ups say New; old seeded circles do not (${scheme})`, async ({ browser }) => {
    const ctx = await newCtx(browser, { width: 360, height: 780, scheme });
    const p = await ctx.newPage();
    await login(p, 'aarav.joshi1@college.edu');
    await p.goto('/events');
    await expect(p.getByTestId('new-tag').first()).toHaveText('New');
    await audit(p, `new tag events ${scheme}`);
    await p.goto('/circles');
    await expect(p.getByTestId('new-tag')).toHaveCount(0);   // seeded circles are 10+ days old
    await p.getByRole('button', { name: 'New circle' }).click();
    const c = p.getByRole('dialog', { name: 'New circle' });
    await c.getByLabel(/^Name/).fill('Midnight Chess');
    await c.getByLabel('Topic').selectOption('social');
    await c.getByLabel('What is it about?').fill('Blitz games after lectures.');
    await c.getByRole('button', { name: 'Create circle' }).click();
    await expect(p).toHaveURL(/\/circles\/.+/);
    await p.goto('/circles');
    await expect(p.locator('li, article', { hasText: 'Midnight Chess' }).getByTestId('new-tag').first()).toHaveText('New');
    await audit(p, `new tag circles ${scheme}`);
    await p.goto('/teamups');
    await p.getByRole('button', { name: 'New post' }).click();
    const d = p.getByRole('dialog', { name: 'New team-up post' });
    await d.getByLabel(/^Title/).fill('Graph theory crash course');
    await d.getByLabel('People wanted').selectOption('1');
    await d.getByRole('button', { name: 'Post' }).click();
    await expect(p).toHaveURL(/\/teamups\/.+/);
    await p.goto('/teamups');
    await expect(p.locator('li, article', { hasText: 'Graph theory crash course' }).getByTestId('new-tag').first()).toHaveText('New');
    await audit(p, `new tag teamups ${scheme}`);
    await ctx.close();
  });
}
