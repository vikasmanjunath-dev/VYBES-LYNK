import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyTheme } from './theme';

describe('applyTheme', () => {
  beforeEach(() => {
    document.head.innerHTML = '<meta name="theme-color" content="#fff">';
    document.documentElement.className = '';
  });
  afterEach(() => vi.restoreAllMocks());
  const media = (dark: boolean) => vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: dark, addEventListener: vi.fn(), removeEventListener: vi.fn() } as unknown as MediaQueryList);

  it('dark and light are explicit', () => {
    media(false);
    applyTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.querySelector('meta[name="theme-color"]')!.getAttribute('content')).toBe('#000000');
    applyTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.querySelector('meta[name="theme-color"]')!.getAttribute('content')).toBe('#f2f2f7');
  });
  it('system follows the OS setting', () => {
    media(true);
    applyTheme('system');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    media(false);
    applyTheme('system');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
