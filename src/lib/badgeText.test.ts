import { describe, expect, it } from 'vitest';
import { badgeText, endsText, friendsLine } from './badgeText';
import { friendsText, phaseBadge } from './events';
import { translate, type Key } from './i18n';
import { statusBadge, timeLeft } from './teamups';

const t = (k: Key) => translate('en', k);

describe('badgeText', () => {
  it('keeps the English the libraries write', () => {
    for (const phase of ['cancelled', 'live', 'ended'] as const) {
      const b = phaseBadge({ phase, is_mine: false, my_rsvp: null })!;
      expect(badgeText(b, t)).toBe(b);
    }
    const mine = statusBadge({ status: 'open', is_mine: true, my_response: null, pending_count: 2 })!;
    expect(badgeText(mine, t)).toBe(mine);
  });
  it('says how long a post has left, like timeLeft', () => {
    const now = Date.parse('2026-11-30T10:00:00Z');
    for (const h of [-1, 0, 1, 23, 24, 25, 72]) {
      const iso = new Date(now + h * 3_600_000).toISOString();
      expect(endsText(iso, t, now), `${h}h`).toBe(timeLeft(iso, now));
    }
  });
  it('writes the friends line like friendsText', () => {
    const names = ['Fay Rao', 'Gus Nair', 'Hal Iyer', 'Ida Sen'];
    for (const n of [0, 1, 2, 3, 4]) expect(friendsLine(n, names, t)).toBe(friendsText({ friends_going: n, friend_names: names }));
  });
});
