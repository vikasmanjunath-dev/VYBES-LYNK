import { describe, expect, it } from 'vitest';
import { parseBounds } from './campus';

describe('parseBounds', () => {
  it('accepts south,west,north,east', () => {
    expect(parseBounds('12.82436,77.51361,12.82584,77.51643')).toEqual({ south: 12.82436, west: 77.51361, north: 12.82584, east: 77.51643 });
  });
  it('rejects empty, malformed and inverted boxes', () => {
    for (const bad of [undefined, '', '1,2,3', 'a,b,c,d', '12.9,77.5,12.8,77.6', '12.8,77.6,12.9,77.5', '95,0,96,1']) expect(parseBounds(bad)).toBeNull();
  });
});
