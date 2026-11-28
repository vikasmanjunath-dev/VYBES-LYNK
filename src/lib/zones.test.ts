import { describe, expect, it } from 'vitest';
import { gridZones } from '../config/zones';
import { areaLabel, busiest, summariseAreas } from './zones';

const B = { south: 12, west: 77, north: 13, east: 78 };
const zones = gridZones(B);
const pin = (id: string, lat: number, lng: number) => ({ id, lat, lng });

describe('summariseAreas', () => {
  it('counts others per area, leaves me out, sorts busiest first', () => {
    const pins = [pin('me', 12.5, 77.5), pin('a', 12.5, 77.5), pin('b', 12.51, 77.49), pin('c', 12.95, 77.05), pin('d', 12.5, 77.5)];
    const s = summariseAreas(pins, zones, 'me');
    expect(s.total).toBe(4);
    expect(s.zones[0]).toMatchObject({ name: 'Centre', count: 3 });
    expect(s.zones[1]).toMatchObject({ name: 'North-west', count: 1 });
    expect(s.zones.reduce((n, x) => n + x.count, 0) + s.other).toBe(s.total);
    expect(s.other).toBe(0);
  });
  it('a person on a shared edge counts once, and people outside every area go to other', () => {
    const edge = summariseAreas([pin('a', 12 + 1 / 3, 77.5)], zones, 'me');
    expect(edge.zones.reduce((n, x) => n + x.count, 0)).toBe(1);
    const out = summariseAreas([pin('a', 40, 40)], zones, 'me');
    expect([out.other, out.total]).toEqual([1, 1]);
    expect(summariseAreas([], zones, 'me')).toMatchObject({ total: 0, other: 0 });
  });
  it('helpers', () => {
    const s = summariseAreas([pin('a', 12.5, 77.5), pin('b', 12.95, 77.05), pin('c', 12.95, 77.05)], zones, 'me');
    expect(busiest(s, 1).map((x) => x.name)).toEqual(['North-west']);
    expect(busiest(s)).toHaveLength(2);
    expect(areaLabel({ name: 'Library', count: 1 })).toBe('Library: 1 person');
    expect(areaLabel({ name: 'Library', count: 2 })).toBe('Library: 2 people');
  });
});
