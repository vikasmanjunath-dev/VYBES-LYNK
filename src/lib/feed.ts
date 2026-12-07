import type { StoryMood } from './types';

/** White text must stay readable: every gradient is dark enough for 4.5:1. */
export const MOOD_BG: Record<StoryMood, string> = {
  sunrise: 'linear-gradient(135deg,#b45309,#be123c)', ocean: 'linear-gradient(135deg,#1d4ed8,#0e7490)', forest: 'linear-gradient(135deg,#166534,#0f766e)',
  grape: 'linear-gradient(135deg,#6d28d9,#a21caf)', ember: 'linear-gradient(135deg,#b91c1c,#c2410c)', slate: 'linear-gradient(135deg,#334155,#1e293b)',
};
export const MOOD_LABEL: Record<StoryMood, string> = { sunrise: 'Sunrise', ocean: 'Ocean', forest: 'Forest', grape: 'Grape', ember: 'Ember', slate: 'Slate' };

/** "5h left", "2d left", "ended". */
export function timeLeft(expiresAt: string, now = Date.now()): string {
  const ms = Date.parse(expiresAt) - now;
  if (!(ms > 0)) return 'ended';
  const m = Math.floor(ms / 60_000);
  if (m < 60) return `${Math.max(m, 1)}m left`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h}h left` : `${Math.floor(h / 24)}d left`;
}

/** Whole-number percentages that add up to 100 (largest remainder), or all zeros when nobody voted. */
export function percentages(counts: number[]): number[] {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total <= 0) return counts.map(() => 0);
  const raw = counts.map((c) => (c / total) * 100);
  const out = raw.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const o of order) { if (left <= 0) break; out[o.i]!++; left--; }
  return out;
}

export const CONFESSION_NOTE = 'Anonymous to other students. A moderator reads it before it shows. Moderators can see who wrote a confession only if it is reported, they must give a reason, and every look-up is logged.';
export const NO_CONTACT_NOTE = 'No links, @handles, e-mail addresses or phone numbers.';
