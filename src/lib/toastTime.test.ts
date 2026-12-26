import { describe, expect, it } from 'vitest';
import { toastMs } from './toastTime';

describe('toastMs', () => {
  it('keeps short toasts at the floor, errors longer', () => {
    expect(toastMs('Saved', undefined, 'success')).toBe(4000);
    expect(toastMs('Could not save', undefined, 'error')).toBe(6000);
  });
  it('grows with the text and is capped', () => {
    expect(toastMs('x'.repeat(60), 'y'.repeat(60), 'info')).toBe(10_000);
    expect(toastMs('x'.repeat(500), undefined, 'info')).toBe(12_000);
  });
});
