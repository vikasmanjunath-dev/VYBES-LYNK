import { describe, expect, it } from 'vitest';
import { gridZones, MAX_ZONES, parseZones } from './zones';

const B = { south: 12, west: 77, north: 13, east: 78 };
const z = (o: Record<string, unknown> = {}) => ({ name: 'Library', south: 12.1, west: 77.1, north: 12.2, east: 77.2, ...o });

describe('gridZones', () => {
  it('splits the campus into 9 compass areas that tile the box exactly', () => {
    const g = gridZones(B);
    expect(g).toHaveLength(9);
    expect(g.map((x) => x.name)).toEqual(['North-west', 'North', 'North-east', 'West', 'Centre', 'East', 'South-west', 'South', 'South-east']);
    expect(Math.max(...g.map((x) => x.north))).toBeCloseTo(13); expect(Math.min(...g.map((x) => x.south))).toBeCloseTo(12);
    expect(Math.min(...g.map((x) => x.west))).toBeCloseTo(77); expect(Math.max(...g.map((x) => x.east))).toBeCloseTo(78);
    expect(new Set(g.map((x) => x.id)).size).toBe(9);
  });
});

describe('parseZones', () => {
  it('falls back to the grid for empty, invalid or non-array input', () => {
    for (const raw of [undefined, '', '  ', 'nope', '{}', '"x"', '[]', '[{"name":"x"}]']) expect(parseZones(raw, B)).toHaveLength(9);
  });
  it('accepts valid zones, cleans names and drops bad entries', () => {
    const raw = JSON.stringify([
      z(), z({ name: '  Main\u200b   Gate ', south: 12.3, north: 12.4 }), z({ name: 'library' }), z({ name: 'x' }), z({ name: 'y'.repeat(25) }),
      z({ name: 'Flipped', south: 12.5, north: 12.4 }), z({ name: 'Bad lat', north: 91 }), z({ name: 'Str', south: '12.1' }), z({ name: 5 }), null, 7,
    ]);
    const out = parseZones(raw, B);
    expect(out.map((x) => x.name)).toEqual(['Library', 'Main Gate']);
    expect(out.map((x) => x.id)).toEqual(['z-0', 'z-1']);
  });
  it('caps the number of zones', () => {
    const many = Array.from({ length: 50 }, (_, i) => z({ name: `Area ${i}` }));
    expect(parseZones(JSON.stringify(many), B)).toHaveLength(MAX_ZONES);
  });
});
