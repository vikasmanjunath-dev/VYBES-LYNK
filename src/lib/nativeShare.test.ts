import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ calls: [] as string[], share: vi.fn(), write: vi.fn(), view: vi.fn() }));
vi.mock('./shell', () => ({ Shell: { open: h.view } }));
vi.mock('./native', () => ({ isNative: true }));
vi.mock('@capacitor/share', () => ({ Share: { share: h.share } }));
vi.mock('@capacitor/filesystem', () => ({ Directory: { Cache: 'CACHE' }, Filesystem: {
  rmdir: vi.fn(async () => { h.calls.push('rmdir'); throw new Error('does not exist'); }),
  writeFile: h.write,
} }));

import { clearShared, nativeShare } from './nativeShare';
import { shareOrCopy } from './share';

beforeEach(() => {
  h.calls.length = 0; h.share.mockReset().mockResolvedValue({}); h.view.mockReset().mockRejectedValue(new Error('no_app'));
  h.write.mockReset().mockImplementation(async () => { h.calls.push('write'); return { uri: 'file:///cache/shared/a.ics' }; });
});

describe('share sheet in the app', () => {
  it('copies the file into the cache, after removing the last one, and shares it', async () => {
    expect(await nativeShare({ title: 'T' }, { name: 'a.ics', blob: new Blob(['BEGIN ಕ']) })).toBe('shared');
    expect(h.calls).toEqual(['rmdir', 'write']);
    const sent = h.write.mock.calls[0]![0] as { path: string; data: string; directory: string };
    expect(sent).toMatchObject({ path: 'shared/a.ics', directory: 'CACHE' });
    expect(new TextDecoder().decode(Uint8Array.from(atob(sent.data), (c) => c.charCodeAt(0)))).toBe('BEGIN ಕ');
    expect(h.share).toHaveBeenCalledWith({ title: 'T', files: ['file:///cache/shared/a.ics'] });
  });
  it('a calendar file is opened for the calendar app; other files go to the sheet', async () => {
    h.view.mockResolvedValue(undefined);
    expect(await nativeShare({}, { name: 'a.ics', blob: new Blob(['x']) })).toBe('shared');
    expect(h.view).toHaveBeenCalledWith({ uri: 'file:///cache/shared/a.ics', type: 'text/calendar' });
    expect(h.share).not.toHaveBeenCalled();
    await nativeShare({}, { name: 'card.png', blob: new Blob(['x']) });
    expect(h.view).toHaveBeenCalledTimes(1);
    expect(h.share).toHaveBeenCalledTimes(1);
  });
  it('tells closing the sheet apart from a failure, and never throws', async () => {
    h.share.mockRejectedValueOnce(new Error('Share canceled'));
    expect(await nativeShare({ url: 'https://x' })).toBe('cancelled');
    h.share.mockRejectedValueOnce(new Error('boom'));
    expect(await nativeShare({ url: 'https://x' })).toBe('failed');
    await expect(clearShared()).resolves.toBeUndefined();
  });
  it('a link opens the sheet; if that fails it is copied instead', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    expect(await shareOrCopy({ url: 'https://x' }, 'https://x')).toBe('shared');
    h.share.mockRejectedValueOnce(new Error('boom'));
    expect(await shareOrCopy({ url: 'https://x' }, 'https://x')).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('https://x');
  });
});
