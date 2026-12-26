import { afterEach, describe, expect, it, vi } from 'vitest';
import { setPageTitle, setWaiting } from './docTitle';

describe('document title', () => {
  it('puts the count on the app icon and takes it off again', () => {
    const set = vi.fn(async () => undefined), clear = vi.fn(async () => { throw new Error('not allowed'); });
    Object.assign(navigator, { setAppBadge: set, clearAppBadge: clear });
    setWaiting(4); expect(set).toHaveBeenCalledWith(4);
    setWaiting(0); expect(clear).toHaveBeenCalled();
    Object.assign(navigator, { setAppBadge: undefined, clearAppBadge: undefined });
  });
  afterEach(() => { setPageTitle(''); setWaiting(0); });
  it('names the page and counts what is waiting', () => {
    setPageTitle('Events'); expect(document.title).toBe('Events · VYBES LYNK');
    setWaiting(3); expect(document.title).toBe('(3) Events · VYBES LYNK');
    setWaiting(120); expect(document.title).toBe('(99+) Events · VYBES LYNK');
    setPageTitle(''); setWaiting(0); expect(document.title).toBe('VYBES LYNK');
  });
});
