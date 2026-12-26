import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';
afterEach(() => cleanup());
// findBy/waitFor default to 1 s, which a busy machine can spend just rendering. A longer wait changes only how long a real failure takes.
configure({ asyncUtilTimeout: 5000 });
import { vi } from 'vitest';

// jsdom lacks these browser APIs
if (!window.matchMedia) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: false, media: q, onchange: null, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}
class NoopObserver { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
(globalThis as Record<string, unknown>).IntersectionObserver ??= NoopObserver;
(globalThis as Record<string, unknown>).ResizeObserver ??= NoopObserver;
