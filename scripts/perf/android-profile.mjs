#!/usr/bin/env node
// T-04: emulated mid-range Android profile. Usage: node scripts/perf/android-profile.mjs http://127.0.0.1:4173 [--out file]
// Needs a DEMO build (VITE_DEMO_MODE=true) so it can sign in without a backend. PW_CHROME_PATH selects the browser binary.
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const url = process.argv[2]; if (!url) { console.error('usage: android-profile.mjs <url> [--out file]'); process.exit(2); }
const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null;
const CPU = Number(process.env.CPU_SLOWDOWN ?? 4);
const NET = { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 }; // "Fast 3G"-class (devtools preset values)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME_PATH || undefined });
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true,
  permissions: ['geolocation'], geolocation: { latitude: 12.8251, longitude: 77.5151 }, serviceWorkers: 'block', locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', NET);
await page.addInitScript(() => { window.__lt = 0; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt += e.duration; }).observe({ type: 'longtask', buffered: true }); } catch {} });
const t0 = Date.now();
await page.goto(url, { waitUntil: 'load', timeout: 120_000 });
const loadMs = Date.now() - t0;
let mapMs = null;
try {
  await page.goto(url.replace(/\/$/, '') + '/login');
  await page.getByLabel('College email').fill(process.env.DEMO_EMAIL ?? 'aarav.joshi1@college.edu');
  await page.getByLabel('Password').fill(process.env.DEMO_PASSWORD ?? 'Vybes@123');  // public demo-data password (demo build only)
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 60_000 });
  const t1 = Date.now();
  await page.getByRole('link', { name: 'Map' }).first().click();
  await page.locator('.leaflet-container').first().waitFor({ timeout: 60_000 });
  await page.locator('.vl-pin, [data-testid="pin-cluster"]').first().waitFor({ timeout: 60_000 });
  mapMs = Date.now() - t1;
} catch (e) { console.error('sign-in / map step failed:', String(e.message).split('\n')[0]); }
const m = await page.evaluate(() => ({ longTaskMs: Math.round(window.__lt), heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576) }));
const text = [`# Emulated mid-range Android profile  ${new Date().toISOString().slice(0, 10)}`, `url=${url}  viewport=360x800  cpu=${CPU}x slower  network=latency ${NET.latency} ms, ${(NET.downloadThroughput * 8 / 1e6).toFixed(1)} Mbit/s down`,
  `load event: ${loadMs} ms`, `map ready after sign-in (tiles container + first pin): ${mapMs ?? 'not reached (sign-in step differs - adjust script)'} ms`, `long tasks total: ${m.longTaskMs} ms`, `JS heap: ${m.heapMB} MB`, 'EMULATION ONLY - not a real device.'].join('\n');
console.log(text); if (out) writeFileSync(out, text + '\n');
await browser.close();
