import L from 'leaflet';
import { describe, expect, it } from 'vitest';
import type { ActivePerson } from '../../lib/types';
import { buildItems, buildPin, CLUSTER_BELOW_ZOOM } from './CampusMap';

const P = { id: 'abc', full_name: 'Aarav Joshi', avatar_url: null };

describe('map pin states', () => {
  it.each([
    ['me', 'me'], ['friend', 'friend'], ['requested', 'requested'],
  ] as const)('%s pin has a %s status dot', (kind, status) => {
    const el = buildPin(P, kind);
    expect(el.getAttribute('data-testid')).toBe(`pin-${kind}`);
    expect(el.querySelector('.vl-pin__dot')?.getAttribute('data-status')).toBe(status);
  });
  it('other pins have no status dot', () => {
    expect(buildPin(P, 'other').querySelector('.vl-pin__dot')).toBeNull();
  });
  it('live pins pulse; ghost pins do not', () => {
    expect(buildPin(P, 'other').querySelector('.vl-pulse')).not.toBeNull();
    const ghost = buildPin(P, 'me', true);
    expect(ghost.querySelector('.vl-pulse')).toBeNull();
    expect(ghost.classList.contains('vl-pin--ghost')).toBe(true);
  });
  it('shows initials, and never injects markup from a name', () => {
    const el = buildPin({ ...P, full_name: '<img src=x onerror=alert(1)> Evil' }, 'other');
    expect(el.querySelector('.vl-pin__face')?.textContent).toBe('<E');
    expect(el.querySelectorAll('img').length).toBe(0);
  });
  it('rejects unsafe avatar URLs', () => {
    expect(buildPin({ ...P, avatar_url: 'javascript:alert(1)' }, 'other').querySelectorAll('img').length).toBe(0);
    // S-02: a remote host that is not our own avatars bucket is never loaded (no tracking pixels)
    expect(buildPin({ ...P, avatar_url: 'https://x.test/a.png' }, 'other').querySelectorAll('img').length).toBe(0);
    expect(buildPin({ ...P, avatar_url: 'blob:http://localhost/abc' }, 'other').querySelectorAll('img').length).toBe(1);
  });
});

function person(i: number, lat: number, lng: number): ActivePerson {
  return { id: `p${i}`, full_name: `Person ${i}`, avatar_url: null, branch: 'CSE', course: 'B.E.', year: 2, interests: [], vibes: [], bio: null, age: null, last_seen: new Date().toISOString(), lat, lng } as unknown as ActivePerson;
}

describe('pin clustering', () => {
  const mk = (zoom: number) => { const el = document.createElement('div'); document.body.appendChild(el); return L.map(el, { center: [12.825, 77.515], zoom }); };
  const near = [person(1, 12.825, 77.515), person(2, 12.8251, 77.5151), person(3, 12.8252, 77.5152)];
  const far = person(4, 12.828, 77.518);
  it('groups nearby people into a count cluster below zoom 17', () => {
    const items = buildItems(mk(16), [...near, far], 'nobody', new Set(), new Set(), null, null);
    const clusters = items.filter((i) => i.type === 'cluster');
    expect(clusters).toHaveLength(1);
    expect(clusters[0]!.type === 'cluster' && clusters[0]!.ids).toHaveLength(3);
    expect(items.filter((i) => i.type === 'pin')).toHaveLength(1); // the far one stays single
  });
  it('shows every person as a pin at zoom 17 and above', () => {
    expect(CLUSTER_BELOW_ZOOM).toBe(17);
    expect(buildItems(mk(17), [...near, far], 'nobody', new Set(), new Set(), null, null).every((i) => i.type === 'pin')).toBe(true);
  });
  it('never clusters me or the selected person (a lone remainder is a plain pin)', () => {
    const items = buildItems(mk(16), near, 'p1', new Set(), new Set(), null, 'p2');
    expect(items.filter((i) => i.type === 'pin').map((i) => i.key).sort()).toEqual(['p1', 'p2', 'p3']);
  });
  it('assigns friend / requested kinds', () => {
    const items = buildItems(mk(17), near, 'p1', new Set(['p2']), new Set(['p3']), null, null);
    const kinds = Object.fromEntries(items.map((i) => [i.key, i.type === 'pin' ? i.kind : 'cluster']));
    expect(kinds).toEqual({ p1: 'me', p2: 'friend', p3: 'requested' });
  });
});
