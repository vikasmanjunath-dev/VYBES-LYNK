import { getLang, translate } from './i18n';
import { initials } from '../components/ui/Avatar';
import { ARCHETYPES } from './vibeQuiz';
import type { Vibe } from '../config/options';
import type { Profile, VibeResult } from './types';

export interface CardModel {
  name: string; line: string; archetype: string | null; interests: string[]; url: string; verified: boolean; campus: string;
}
export interface CardOptions { showVibe: boolean; showInterests: boolean }
export const CARD_W = 1080;
export const CARD_H = 1350;

/** Link a scanner opens: the person's profile (needs a college login, and follows their privacy settings). */
export function profileUrl(origin: string, id: string): string { return `${origin.replace(/\/$/, '')}/u/${id}`; }

/** Only what the profile page already shows to other students, and only the parts the person switched on. */
export function cardModel(p: Pick<Profile, 'id' | 'full_name' | 'branch' | 'year' | 'interests'>, vibe: VibeResult | null, opts: CardOptions,
  ctx: { origin: string; campus: string; verified: boolean }): CardModel {
  const a = vibe ? ARCHETYPES[vibe.top_vibe as Vibe] : undefined;
  return {
    name: p.full_name.trim(), line: `${p.branch} · ${translate(getLang(), 'find.s.year').replace('{n}', String(p.year))} · ${ctx.campus}`,
    archetype: opts.showVibe && a ? a.name : null,
    interests: opts.showInterests ? p.interests.slice(0, 5) : [],
    url: profileUrl(ctx.origin, p.id), verified: ctx.verified, campus: ctx.campus,
  };
}

export function cardFileName(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
  return `vybes-lynk-${slug || 'card'}.png`;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(/\s+/); const lines: string[] = []; let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = `${lines[maxLines - 1]!.replace(/\s*\S*$/, '')}…`; }
  return lines;
}

/** Draws the card (1080 x 1350) onto a canvas. */
export function drawCard(canvas: HTMLCanvasElement, m: CardModel, qr: boolean[][]): void {
  canvas.width = CARD_W; canvas.height = CARD_H;
  const c = canvas.getContext('2d');
  if (!c) return;
  const g = c.createLinearGradient(0, 0, CARD_W, CARD_H);
  g.addColorStop(0, '#4338ca'); g.addColorStop(1, '#c026d3');
  c.fillStyle = g; c.fillRect(0, 0, CARD_W, CARD_H);
  c.fillStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.arc(CARD_W - 120, 160, 260, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(80, CARD_H - 420, 200, 0, Math.PI * 2); c.fill();
  const font = (w: number, px: number) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  c.textBaseline = 'alphabetic'; c.fillStyle = '#fff';

  c.font = font(800, 40); c.fillText('VYBES LYNK', 80, 120);
  // initials badge
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.arc(160, 290, 90, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; c.font = font(800, 80); c.textAlign = 'center';
  c.fillText(initials(m.name), 160, 320, 160);
  c.textAlign = 'left';

  c.font = font(800, 92);
  let y = 500;
  for (const line of wrap(c, m.name, CARD_W - 160, 2)) { c.fillText(line, 80, y, CARD_W - 160); y += 104; }
  if (m.verified) { c.font = font(700, 34); c.fillStyle = 'rgba(255,255,255,0.95)'; c.fillText('✓ Verified student', 80, y - 8); y += 56; }
  c.fillStyle = 'rgba(255,255,255,0.9)'; c.font = font(600, 42); c.fillText(m.line, 80, y); y += 90;

  if (m.archetype) { c.fillStyle = '#fff'; c.font = font(800, 50); c.fillText(m.archetype, 80, y); y += 80; }
  if (m.interests.length) {
    c.font = font(600, 34); let x = 80;
    for (const t of m.interests) {
      const w = Math.min(c.measureText(t).width + 48, CARD_W - 160);
      if (x + w > CARD_W - 80) { x = 80; y += 76; }
      c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.roundRect(x, y - 44, w, 64, 32); c.fill();
      c.fillStyle = '#fff'; c.fillText(t, x + 24, y, w - 48); x += w + 16;
    }
  }

  // QR on a white panel, bottom right; tagline bottom left
  const panel = 380, qx = CARD_W - 80 - panel, qy = CARD_H - 80 - panel;
  c.fillStyle = '#fff'; c.beginPath(); c.roundRect(qx, qy, panel, panel, 32); c.fill();
  const n = qr.length, quiet = 3, cell = Math.floor((panel - 40) / (n + quiet * 2)), size = cell * (n + quiet * 2);
  const ox = qx + (panel - size) / 2 + quiet * cell, oy = qy + (panel - size) / 2 + quiet * cell;
  c.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr[r]![k]) c.fillRect(ox + k * cell, oy + r * cell, cell, cell);
  c.fillStyle = '#fff'; c.font = font(800, 54); c.fillText('Find your people.', 80, CARD_H - 200);
  c.fillText('Discover your vibe.', 80, CARD_H - 130);
  c.font = font(600, 30); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillText('Scan to open my profile', 80, CARD_H - 70);
}
