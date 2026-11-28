import { describe, expect, it } from 'vitest';
import { distanceLabel, haversineM, insideBounds, isActive, isImplausibleJump, roundCoord } from './geo';

const B = { south: 12.822, north: 12.828, west: 77.512, east: 77.518 };

describe('geo helpers', () => {
  it('insideBounds includes the edges and excludes everything outside', () => {
    expect(insideBounds(12.825, 77.515, B)).toBe(true);
    expect(insideBounds(12.822, 77.512, B)).toBe(true);
    expect(insideBounds(12.828, 77.518, B)).toBe(true);
    expect(insideBounds(12.8219, 77.515, B)).toBe(false);
    expect(insideBounds(12.825, 77.5181, B)).toBe(false);
  });
  it('roundCoord matches the database (4 decimals)', () => {
    expect(roundCoord(12.82514999)).toBe(12.8251);
    expect(roundCoord(77.51516)).toBe(77.5152);
    expect(roundCoord(-0.00004)).toBe(-0);
  });
  it('haversine is symmetric, zero for the same point and about 111 m per 0.001 degree of latitude', () => {
    const a = { lat: 12.825, lng: 77.515 }, b = { lat: 12.826, lng: 77.515 };
    expect(haversineM(a, a)).toBe(0);
    expect(haversineM(a, b)).toBeCloseTo(haversineM(b, a), 6);
    expect(haversineM(a, b)).toBeGreaterThan(110);
    expect(haversineM(a, b)).toBeLessThan(112);
  });
  it('distance labels round to 10 m and switch to km', () => {
    expect(distanceLabel(5)).toBe('right here');
    expect(distanceLabel(123)).toBe('120 m away');
    expect(distanceLabel(999)).toBe('1000 m away');
    expect(distanceLabel(1500)).toBe('1.5 km away');
  });
  it('isActive uses a 3-minute window by default', () => {
    const now = Date.UTC(2026, 10, 10, 10, 0, 0);
    expect(isActive(now - 179_000, now)).toBe(true);
    expect(isActive(now - 181_000, now)).toBe(false);
    expect(isActive(new Date(now - 10_000).toISOString(), now)).toBe(true);
    expect(isActive(now - 60_000, now, 30_000)).toBe(false);
  });
});

describe('isImplausibleJump (Sa-05)', () => {
  const at = (lat: number, lng: number, seenAt: number) => ({ lat, lng, seenAt });
  const T = 1_000_000;
  it('walking pace is fine', () => { expect(isImplausibleJump(at(12.825, 77.515, T - 100_000), { lat: 12.8265, lng: 77.5165 }, T)).toBe(false); });
  it('a 100 m wobble in the same second is noise', () => { expect(isImplausibleJump(at(12.825, 77.515, T), { lat: 12.8259, lng: 77.515 }, T)).toBe(false); });
  it('280 m in a second is a teleport', () => { expect(isImplausibleJump(at(12.825, 77.515, T), { lat: 12.8271, lng: 77.5171 }, T)).toBe(true); });
  it('a long gap is not judged (phone was off)', () => { expect(isImplausibleJump(at(12.825, 77.515, T - 1_200_000), { lat: 12.8271, lng: 77.5171 }, T)).toBe(false); });
  it('no previous position, nothing to judge', () => { expect(isImplausibleJump(null, { lat: 12.8, lng: 77.5 }, T)).toBe(false); });
});
