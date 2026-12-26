import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setLang, translate } from '../lib/i18n';
import { PresenceProvider, usePresence } from './PresenceContext';

vi.mock('./AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: { location_consent_at: '2026-01-01' }, setProfile: vi.fn() }) }));
vi.mock('../lib/api', () => ({ api: { profiles: { getPrivate: () => Promise.resolve({ location_consent_at: '2026-01-01' }) }, presence: new Proxy({}, { get: (_, k) => () => Promise.resolve(k === 'getMine' ? { is_live: false } : null) }) } }));
afterEach(() => { setLang('en'); vi.restoreAllMocks(); localStorage.clear(); });

it('a phone without location says so in the chosen language', async () => {
  await import('../lib/i18n.hi');
  setLang('hi');
  await vi.waitFor(() => expect(translate('hi', 'loc.none')).not.toMatch(/Location/));
  delete (navigator as { geolocation?: unknown }).geolocation;
  delete (Object.getPrototypeOf(navigator) as { geolocation?: unknown }).geolocation;
  const { result } = renderHook(() => usePresence(), { wrapper: PresenceProvider });
  await vi.waitFor(() => expect(result.current.ready).toBe(true));
  await act(async () => { await result.current.goLive().catch(() => undefined); });
  await vi.waitFor(() => expect(result.current.error).toBe(translate('hi', 'loc.none')));
});
