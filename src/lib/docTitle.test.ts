import { afterEach, describe, expect, it } from 'vitest';
import { setPageTitle, setWaiting } from './docTitle';

describe('document title', () => {
  afterEach(() => { setPageTitle(''); setWaiting(0); });
  it('names the page and counts what is waiting', () => {
    setPageTitle('Events'); expect(document.title).toBe('Events · VYBES LYNK');
    setWaiting(3); expect(document.title).toBe('(3) Events · VYBES LYNK');
    setWaiting(120); expect(document.title).toBe('(99+) Events · VYBES LYNK');
    setPageTitle(''); setWaiting(0); expect(document.title).toBe('VYBES LYNK');
  });
});
