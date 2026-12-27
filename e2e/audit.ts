import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export async function sizes(page: Page) {
  return page.evaluate(() => {
    const out: { label: string; w: number; h: number }[] = [];
    const sel = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=switch], [role=checkbox], [role=tab]';
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || st.display === 'none') continue;
      if (el.classList.contains('sr-only') || el.closest('.sr-only') || (r.width <= 1 && r.height <= 1)) continue; // visually hidden (skip link, screen-reader list)
      if (el.closest('[data-testid="terms-hit"], [data-testid="no-usn-hit"], [data-testid="tick-hit"]')) continue; // asserted separately through its 44 px wrapper
      if (el.closest('[aria-hidden="true"], .leaflet-control-attribution')) continue;
      if (el.tagName === 'A' && getComputedStyle(el).display === 'inline') continue; // inline links in prose are exempt (WCAG 2.5.8)
      let w = r.width, h = r.height;
      const host = el.classList.contains('hit44') ? el : el.closest<HTMLElement>('.hit44');
      if (host) {
        const a = getComputedStyle(host, '::after');
        w = Math.max(w, parseFloat(a.width) || 0); h = Math.max(h, parseFloat(a.height) || 0);
      }
      out.push({ label: (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40), w: Math.round(w), h: Math.round(h) });
    }
    return out;
  });
}

/** One page, three checks: no horizontal overflow, axe (WCAG 2.1 AA, serious or critical), and every interactive control at least 44 px. */
export async function audit(page: Page, label: string) {
  await page.mouse.move(0, 0);
  await page.waitForTimeout(800); // route transitions and hover states settle first
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `${label}: horizontal overflow`).toBeLessThanOrEqual(0);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('.leaflet-control-attribution').analyze();
  const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), `${label}: axe`).toEqual([]);
  const small = (await sizes(page)).filter((s) => s.w < 44 || s.h < 44);
  expect(small.map((s) => `${s.label} ${s.w}x${s.h}`), `${label}: controls under 44 px`).toEqual([]);
}
