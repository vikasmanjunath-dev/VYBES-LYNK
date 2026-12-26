import { ApiError } from '../errors';
import type { Api } from './types';

/**
 * Browser tests only: a demo call named in sessionStorage `vl-e2e-fail` (comma list, e.g. `events.list`) fails while the name is there.
 * Applied only when the build sets VITE_E2E_FAULTS=true (playwright.config.ts); other builds drop this module, and the release check refuses the flag.
 */
export function withFaults(api: Api): Api {
  const failing = (name: string) => (sessionStorage.getItem('vl-e2e-fail') ?? '').split(',').includes(name);
  for (const [group, methods] of Object.entries(api) as [string, Record<string, (...a: unknown[]) => unknown>][]) {
    for (const [key, fn] of Object.entries(methods)) {
      if (typeof fn === 'function') methods[key] = (...args) => (failing(`${group}.${key}`) ? Promise.reject(new ApiError('unknown')) : fn.apply(methods, args));
    }
  }
  return api;
}
