import { expect, test } from '@playwright/test';
import { login, newCtx, parkApp } from './helpers';

/** 60 live pins: pan the map and sample frame times. Headless Chrome renders in software, so the thresholds are deliberately modest; the numbers are printed. */
test('60 live pins stay smooth while panning and zooming', async ({ browser }) => {
  test.setTimeout(180_000);
  const ctx = await newCtx(browser, { width: 412, height: 915 });
  const page = await ctx.newPage();
  await login(page);
  await parkApp(page);
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2') ?? '{}');
    const now = Date.now();
    for (let i = 0; i < 36; i++) {
      const base = db.users[i % 30];
      const id = `99999999-0000-4000-8000-${String(i).padStart(12, '0')}`;
      db.users.push({ ...base, id, email: `perf${i}@college.edu`, usn: `1DT26PF${String(i).padStart(3, '0')}`, full_name: `Perf Student ${i}` });
      db.presence[id] = { is_live: true, ghost: false, lat: 12.8251 + (((i * 37) % 100) / 100 - 0.5) * 0.0045, lng: 77.5151 + (((i * 53) % 100) / 100 - 0.5) * 0.0045, last_seen: now };
    }
    localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
  });
  await page.goto('/map'); // full reload so the in-browser backend picks up the injected students
  await expect.poll(async () => page.getByTestId('people-list-sr').locator('li').count(), { timeout: 20_000 }).toBeGreaterThanOrEqual(59);
  const live = await page.getByTestId('people-list-sr').locator('li').count();

  const sample = () => page.evaluate(() => {
    (window as unknown as { __f: number[] }).__f = [];
    let last = performance.now();
    const tick = (t: number) => { (window as unknown as { __f: number[] }).__f.push(t - last); last = t; (window as unknown as { __r: number }).__r = requestAnimationFrame(tick); };
    (window as unknown as { __r: number }).__r = requestAnimationFrame(tick);
  });
  const stop = () => page.evaluate(() => {
    cancelAnimationFrame((window as unknown as { __r: number }).__r);
    const f = (window as unknown as { __f: number[] }).__f.slice(2).sort((a, b) => a - b);
    const avg = f.reduce((s, x) => s + x, 0) / f.length;
    return { frames: f.length, avgMs: avg, p95Ms: f[Math.floor(f.length * 0.95)] ?? 0, fps: 1000 / avg, slowPct: (f.filter((x) => x > 33.4).length / f.length) * 100 };
  });

  const map = page.getByTestId('campus-map');
  const box = (await map.boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;

  // zoom in twice so individual pins (not clusters) are on screen, then pan around
  await page.mouse.dblclick(cx, cy); await page.waitForTimeout(700);
  await page.mouse.dblclick(cx, cy); await page.waitForTimeout(900);
  const pins = await page.locator('.vl-pin').count();

  await sample();
  for (let i = 0; i < 6; i++) {
    await page.mouse.move(cx, cy); await page.mouse.down();
    await page.mouse.move(cx + 120, cy + 60, { steps: 25 }); await page.mouse.move(cx - 80, cy - 40, { steps: 25 });
    await page.mouse.up();
  }
  const pan = await stop();
  await page.evaluate(() => void 0);
  console.log(`PERF live=${live} pinsOnScreen=${pins} frames=${pan.frames} avg=${pan.avgMs.toFixed(1)}ms p95=${pan.p95Ms.toFixed(1)}ms fps=${pan.fps.toFixed(0)} slow>33ms=${pan.slowPct.toFixed(1)}%`);
  expect(pan.fps, 'average frame rate while panning').toBeGreaterThan(30);
  expect(pan.slowPct, 'share of frames over 33 ms').toBeLessThan(25);

  // zooming out re-clusters; that must be quick too
  await page.getByRole('button', { name: 'Show whole campus' }).click();
  const t0 = Date.now();
  await expect.poll(async () => page.locator('.vl-cluster').count()).toBeGreaterThan(0);
  console.log(`PERF recluster-after-zoom-out ${Date.now() - t0}ms`);
  await ctx.close();
});
