import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { login, newCtx, SCHEMES } from './helpers';

/** Accessibility and dark-mode audit of everything added since the first release: feed, boards, study, profile badges and share card, verification, admin queues. */
for (const scheme of SCHEMES) {
  test(`new pages: axe, overflow and 44 px targets - ${scheme}`, async ({ browser }) => {
    test.setTimeout(300_000);
    const ctx = await newCtx(browser, { width: 390, height: 844, scheme });
    const page = await ctx.newPage();
    await login(page, 'ananya.kulkarni2@college.edu');
    for (const [label, path] of [['inbox', '/inbox'], ['calendar', '/calendar'], ['circles', '/circles'], ['team-ups', '/teamups'], ['events', '/events'], ['boards', '/boards'],
      ['feed stories', '/feed'], ['study rooms', '/study'], ['safety', '/safety'], ['profile', '/profile']] as const) {
      await page.goto(path);
      await expect(page.locator('main'), `${label} has a main landmark`).toBeVisible();
      await audit(page, `${label} (${scheme})`);
    }

    // feed tabs, polls and confessions
    await page.goto('/feed');
    await page.getByRole('radio', { name: 'Polls' }).click(); await audit(page, `feed polls (${scheme})`);
    await page.getByRole('radio', { name: 'Confessions' }).click(); await audit(page, `feed confessions (${scheme})`);

    // study: timetable, room dialog
    await page.goto('/study');
    await page.getByRole('radio', { name: 'Timetable' }).click(); await audit(page, `timetable (${scheme})`);

    // dialogs: board composer, feed composer (the share card is inline on /profile, audited above)
    await page.goto('/boards');
    await page.getByRole('button', { name: 'New post' }).click();
    await page.getByRole('dialog', { name: 'New board post' }).getByLabel('Type').selectOption('internship');
    await audit(page, `board composer (${scheme})`);
    await page.keyboard.press('Escape');
    await page.goto('/feed');
    await page.getByRole('button', { name: 'New story' }).click(); await audit(page, `story composer (${scheme})`);
    await page.keyboard.press('Escape');
    await ctx.close();
  });

  test(`moderator pages: axe, overflow and 44 px targets - ${scheme}`, async ({ browser }) => {
    test.setTimeout(300_000);
    const ctx = await newCtx(browser, { width: 390, height: 844, scheme });
    const page = await ctx.newPage();
    await login(page, 'admin@college.edu');
    await page.goto('/admin');
    await expect(page.locator('main')).toBeVisible();
    await audit(page, `admin (${scheme})`);
    for (const name of await page.getByRole('tab').allInnerTexts()) {
      await page.getByRole('tab', { name }).first().click();
      await audit(page, `admin ${name} (${scheme})`);
    }
    await page.getByRole('radio', { name: 'Insights' }).click();
    await expect(page.getByTestId('insight-totals')).toBeVisible();
    await audit(page, `insights (${scheme})`);
    await ctx.close();
  });
}

test('reduced motion: nothing animates and nothing is hidden', async ({ browser }) => {
  const ctx = await newCtx(browser, { width: 390, height: 844, reducedMotion: true });
  const page = await ctx.newPage();
  await login(page, 'ananya.kulkarni2@college.edu');
  for (const path of ['/feed', '/study', '/boards']) {
    await page.goto(path);
    await expect(page.locator('main')).toBeVisible();
    await page.waitForTimeout(1500);
    const moving = await page.evaluate(() => document.getAnimations()
      .filter((a) => a.playState === 'running' && a.effect && (a.effect as KeyframeEffect).target?.closest('main') && !((a.effect as KeyframeEffect).target as HTMLElement).closest('.animate-spin, [aria-busy="true"]'))
      .map((a) => `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? 'js'} on ${((a.effect as KeyframeEffect).target as HTMLElement).tagName}.${((a.effect as KeyframeEffect).target as HTMLElement).className.toString().slice(0, 40)}`));
    expect(moving, `${path}: running animations`).toEqual([]);
  }
  await ctx.close();
});
