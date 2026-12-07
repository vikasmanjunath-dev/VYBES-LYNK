import { describe, expect, it } from 'vitest';
import { isSearchShortcut } from './shortcuts';

const ev = (target: EventTarget, extra: Partial<KeyboardEvent> = {}) => ({ key: '/', ctrlKey: false, metaKey: false, altKey: false, defaultPrevented: false, target, ...extra });

describe('isSearchShortcut', () => {
  it('fires only for a bare slash outside fields and dialogs', () => {
    const div = document.createElement('div');
    expect(isSearchShortcut(ev(div), false)).toBe(true);
    expect(isSearchShortcut(ev(document.createElement('input')), false)).toBe(false);
    expect(isSearchShortcut(ev(div), true)).toBe(false);
    expect(isSearchShortcut(ev(div, { metaKey: true }), false)).toBe(false);
  });
});
