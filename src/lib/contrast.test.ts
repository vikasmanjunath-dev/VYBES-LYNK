/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

type RGB = number[];
const css = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8');
const block = (start: string) => css.slice(css.indexOf(start), css.indexOf('color-scheme', css.indexOf(start)));
const rgb = (theme: string, name: string): RGB => theme.match(new RegExp(`--${name}: (\\d+) (\\d+) (\\d+)`))!.slice(1).map(Number);
const lum = (c: RGB) => c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const ratio = (a: RGB, b: RGB) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
const mix = (top: RGB, base: RGB, a: number) => top.map((v, i) => v * a + base[i]! * (1 - a));

/** The strongest tint of its own colour each text colour is drawn on (rest, hover or active). */
const OWN = { accent: 0.15, ok: 0.12, pink: 0.12, warn: 0.12, danger: 0.08, muted: 0 } as const;
/** The strongest grey fill under each text colour. */
const FILL = { light: { accent: 0.16, ok: 0.16, pink: 0.14, warn: 0.14, danger: 0.14, muted: 0.16 }, dark: { accent: 0.24, ok: 0.24, pink: 0.24, warn: 0.24, danger: 0.24, muted: 0.24 } };

describe.each([['light', block(':root, .light')], ['dark', block('.dark {')]] as const)('%s theme text contrast', (name, theme) => {
  it.each(Object.keys(OWN) as (keyof typeof OWN)[])('%s is 4.5:1 on the page and on cards, tinted or filled', (colour) => {
    const text = rgb(theme, colour);
    for (const base of [rgb(theme, 'bg'), rgb(theme, 'surface')]) {
      expect(ratio(text, mix(text, base, OWN[colour]))).toBeGreaterThanOrEqual(4.5);
      expect(ratio(text, mix(rgb(theme, 'fill'), base, FILL[name][colour]))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('white on filled buttons and count badges is 4.5:1', () => {
    for (const fill of ['g1', 'badge']) {
      const c = theme.includes(`--${fill}:`) ? rgb(theme, fill) : rgb(block(':root, .light'), fill);
      expect(ratio([255, 255, 255], c)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? sources(join(dir, e.name)) : /(?<!\.test)\.tsx$/.test(e.name) && e.name !== 'DesignPage.tsx' ? [join(dir, e.name)] : []);

it('no component goes past the tints checked above', () => {
  const bad: string[] = [];
  for (const file of sources(join(process.cwd(), 'src'))) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/bg-(accent|ok|pink|warn|danger)\/(?:(\d+)|\[([\d.]+)\])/g)) {
      const colour = m[1] as keyof typeof OWN, a = m[2] ? Number(m[2]) / 100 : Number(m[3]);
      // warn tints carry ink text; a solid-ish accent bar has no text
      if (colour !== 'warn' && a < 0.5 && a > OWN[colour]) bad.push(`${file}: ${m[0]}`);
    }
    // white on the light-on-dark accent, or on a brightened button, drops below 4.5:1
    for (const m of src.matchAll(/bg-accent(?![/\w-])[^'"`]*text-white|hover:brightness-1[1-9]\d/g)) bad.push(`${file}: ${m[0]}`);
  }
  expect(bad).toEqual([]);
});
