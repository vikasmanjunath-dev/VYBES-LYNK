import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const app = vi.hoisted(() => ({ native: false }));
const toast = vi.hoisted(() => vi.fn());
vi.mock('./native', () => ({ get isNative() { return app.native; }, appOrigin: () => (app.native ? 'https://site.example' : window.location.origin) }));
vi.mock('../context/ToastContext', () => ({ useToast: () => ({ toast }) }));

import { useDownload } from '../hooks/useDownload';

const sources = import.meta.glob('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

afterEach(() => { app.native = false; vi.restoreAllMocks(); toast.mockClear(); });

describe('inside the Android app', () => {
  it('no link is built from the app\'s own local address', () => {
    const own = Object.entries(sources).filter(([p, s]) => !/\.test\.|\/native\.ts$/.test(p) && /location\.(origin|href\b(?!\s*=))/.test(s)).map(([p]) => p);
    expect(own).toEqual([]);
  });
  it('a file is saved on the website, and in the app the person is told where to go instead of nothing happening', () => {
    Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { result } = renderHook(() => useDownload());
    expect(result.current('a.ics', new Blob(['x']))).toBe(true);
    expect([click.mock.calls.length, toast.mock.calls.length]).toEqual([1, 0]);
    app.native = true;
    expect(result.current('a.ics', new Blob(['x']))).toBe(false);
    expect(click).toHaveBeenCalledTimes(1);
    expect(toast.mock.calls[0]![0].title).toContain('https://site.example');
  });
});
