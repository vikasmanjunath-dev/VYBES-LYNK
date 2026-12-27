import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ style: vi.fn(async () => {}), paint: vi.fn(async () => {}) }));
vi.mock('./native', () => ({ isNative: true }));
vi.mock('./shell', () => ({ Shell: { paint: h.paint } }));
vi.mock('@capacitor/status-bar', () => ({ StatusBar: { setStyle: h.style }, Style: { Dark: 'DARK', Light: 'LIGHT' } }));

import { applyTheme } from './theme';

describe('system bars in the Android app', () => {
  it('icons and the strip behind them both follow the theme chosen in the app', async () => {
    applyTheme('dark');
    await vi.waitFor(() => expect(h.paint).toHaveBeenLastCalledWith({ color: '#000000' }));
    expect(h.style).toHaveBeenLastCalledWith({ style: 'DARK' });
    applyTheme('light');
    await vi.waitFor(() => expect(h.paint).toHaveBeenLastCalledWith({ color: '#f2f2f7' }));
    expect(h.style).toHaveBeenLastCalledWith({ style: 'LIGHT' });
  });
});
