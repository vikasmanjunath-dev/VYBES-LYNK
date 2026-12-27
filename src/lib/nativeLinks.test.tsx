import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const app = vi.hoisted(() => ({ native: false }));
const toast = vi.hoisted(() => vi.fn());
const share = vi.hoisted(() => vi.fn(async () => 'shared'));
vi.mock('./nativeShare', () => ({ nativeShare: share }));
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
  it('a file is saved on the website, and in the app it goes to the share sheet instead of nothing happening', async () => {
    Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { result } = renderHook(() => useDownload());
    expect(await result.current('a.ics', new Blob(['x']))).toBe('saved');
    expect([click.mock.calls.length, share.mock.calls.length]).toEqual([1, 0]);
    app.native = true;
    expect(await result.current('a.ics', new Blob(['x']))).toBe('shared');
    expect([click.mock.calls.length, share.mock.calls.length, toast.mock.calls.length]).toEqual([1, 1, 0]);
    share.mockResolvedValueOnce('failed');
    await result.current('a.ics', new Blob(['x']));
    expect(toast.mock.calls[0]![0].tone).toBe('error');
  });
});
