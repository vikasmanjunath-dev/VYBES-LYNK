import { describe, expect, it } from 'vitest';
import { cardFileName, cardModel, profileUrl } from './shareCard';

const p = { id: 'abc-123', full_name: '  Ira Idcheck ', branch: 'CSE', year: 2, interests: ['Chess', 'Football', 'Anime', 'Coding', 'Music', 'Art', 'Food'] };
const ctx = { origin: 'https://vybes-lynk.vercel.app/', campus: 'DSATM', verified: true };

describe('share card', () => {
  it('builds the profile link without a double slash', () => expect(profileUrl('https://x.app/', 'u1')).toBe('https://x.app/u/u1'));
  it('shows only what is switched on, with at most 5 interests', () => {
    const all = cardModel(p, { top_vibe: 'Coder', runner_up: null, taken_at: '' }, { showVibe: true, showInterests: true }, ctx);
    expect(all).toMatchObject({ name: 'Ira Idcheck', line: 'CSE · Year 2 · DSATM', archetype: 'The Night-Shift Builder', url: 'https://vybes-lynk.vercel.app/u/abc-123', verified: true });
    expect(all.interests).toHaveLength(5);
    const none = cardModel(p, { top_vibe: 'Coder', runner_up: null, taken_at: '' }, { showVibe: false, showInterests: false }, ctx);
    expect(none.archetype).toBeNull();
    expect(none.interests).toEqual([]);
  });
  it('no vibe result means no archetype line', () => expect(cardModel(p, null, { showVibe: true, showInterests: false }, ctx).archetype).toBeNull());
  it('makes a safe file name', () => {
    expect(cardFileName('Ira Idcheck')).toBe('vybes-lynk-ira-idcheck.png');
    expect(cardFileName('../../x\\y')).toBe('vybes-lynk-x-y.png');
    expect(cardFileName('???')).toBe('vybes-lynk-card.png');
  });
});

describe('drawCard with awkward names', () => {
  it('keeps every line inside the card and never splits a character', async () => {
    const { drawCard, CARD_W } = await import('./shareCard');
    const calls: [string, number, number | undefined][] = [];
    const ctx = new Proxy({ measureText: (t: string) => ({ width: t.length * 40 }), createLinearGradient: () => ({ addColorStop: () => undefined }), fillText: (t: string, x: number, _y: number, max?: number) => calls.push([t, x, max]) } as Record<string, unknown>,
      { get: (o, k: string) => (k in o ? o[k] : () => undefined), set: () => true });
    const long = 'A'.repeat(80);
    drawCard({ getContext: () => ctx } as unknown as HTMLCanvasElement, { name: `\u{1F525}${long}`, line: 'CSE', archetype: null, interests: ['x'.repeat(60)], url: 'u', verified: false, campus: 'DSATM' }, [[true]]);
    expect(calls.map((c) => c[0])).toContain('\u{1F525}');
    expect(calls.find((c) => c[0].includes(long))![2]).toBe(CARD_W - 160);
    expect(calls.find((c) => c[0].startsWith('xxx'))![2]).toBeLessThanOrEqual(CARD_W - 160);
  });
});
