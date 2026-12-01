import { describe, expect, it } from 'vitest';
import { CLOSE_BELOW, DETENTS, snapDetent } from './sheet';

const H = 800;

describe('bottom sheet detents', () => {
  it('has the three spec detents and a 20 % close threshold', () => {
    expect([...DETENTS]).toEqual([0.3, 0.6, 0.92]);
    expect(CLOSE_BELOW).toBe(0.2);
  });
  it('snaps to the nearest detent when released at rest', () => {
    expect(snapDetent(0.33, 0, H)).toBe(0.3);
    expect(snapDetent(0.5, 0, H)).toBe(0.6);
    expect(snapDetent(0.8, 0, H)).toBe(0.92);
    expect(snapDetent(1.1, 0, H)).toBe(0.92); // rubber-banded past the top
  });
  it('closes when released below 20 %', () => {
    expect(snapDetent(0.15, 0, H)).toBe('close');
    expect(snapDetent(0.2, 0, H)).not.toBe('close');
  });
  it('uses release velocity: a fast flick up moves to the next detent, a fast flick down closes', () => {
    expect(snapDetent(0.35, -800, H)).toBe(0.6); // up (negative = up); an extreme flick reaches the top
    expect(snapDetent(0.35, -2400, H)).toBe(0.92);
    expect(snapDetent(0.3, 1600, H)).toBe('close'); // down fast from the lowest detent
    expect(snapDetent(0.6, 1000, H)).toBe(0.3);
  });
});
