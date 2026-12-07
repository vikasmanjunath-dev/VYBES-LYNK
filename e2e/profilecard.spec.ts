import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login, newCtx } from './helpers';

test('profile: milestones with progress, and a shareable card with a QR code', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const p = await ctx.newPage();
  await login(p, 'ananya.kulkarni2@college.edu');
  await p.goto('/profile');
  await expect(p.getByTestId('badges-count')).toContainText('Only you see these');
  await expect(p.getByTestId('badges-grid').getByText('Connector', { exact: true })).toBeVisible();
  await expect(p.getByTestId('badges-grid')).toContainText('(0/15)');   // locked badge shows progress

  const card = p.getByTestId('share-card');
  await card.scrollIntoViewIfNeeded();
  const canvas = card.getByTestId('card-canvas');
  await expect(canvas).toBeVisible();
  const painted = async () => canvas.evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let white = 0;
    for (let i = 0; i < d.length; i += 4 * 997) if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 255) white++;
    return { w: c.width, h: c.height, white };
  });
  const a = await painted();
  expect(a).toMatchObject({ w: 1080, h: 1350 });
  expect(a.white).toBeGreaterThan(5);                   // QR panel and text are drawn
  await expect(canvas).toHaveAttribute('aria-label', /Ananya Kulkarni.*QR code/);

  await card.getByRole('switch', { name: 'Show my vibe' }).click();
  await expect(card.getByRole('switch', { name: 'Show my vibe' })).toHaveAttribute('aria-checked', 'false');
  const dl = p.waitForEvent('download');
  await card.getByRole('button', { name: 'Save picture' }).click();
  expect((await dl).suggestedFilename()).toBe('vybes-lynk-ananya-kulkarni.png');

  await p.mouse.move(0, 0);
  await p.waitForTimeout(700);
  const r = await new AxeBuilder({ page: p }).include('[data-testid=share-card]').include('[data-testid=badges-grid]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
  await ctx.close();
});
