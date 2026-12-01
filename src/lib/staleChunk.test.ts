import { beforeEach, describe, expect, it } from 'vitest';
import { claimReload, isChunkError } from './staleChunk';

beforeEach(() => sessionStorage.clear());

describe('staleChunk', () => {
  it('recognises a missing page file in each browser', () => {
    for (const m of ['Failed to fetch dynamically imported module: https://x/assets/Map-1.js', 'error loading dynamically imported module', 'Importing a module script failed.', 'Unable to preload CSS for /assets/a.css']) expect(isChunkError(new TypeError(m))).toBe(true);
    expect(isChunkError(new TypeError('Cannot read properties of undefined'))).toBe(false);
  });
  it('reloads once a minute at most and never offline', () => {
    expect(claimReload(100_000, false)).toBe(false);
    expect(claimReload(100_000, true)).toBe(true);
    expect(claimReload(130_000, true)).toBe(false);
    expect(claimReload(170_000, true)).toBe(true);
  });
});
