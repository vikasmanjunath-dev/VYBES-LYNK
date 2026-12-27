import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_FILTERS } from '../filters';
import { createDemoApi, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const as = async (e: string) => { await api.auth.signIn(e, DEMO_PASSWORD); };
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('demo saved searches', () => {
  it('saves, lists newest first, deletes, and is private per person', async () => {
    await as('aarav.joshi1@college.edu');
    const id = await api.savedFilters.save('CSE year 2', { ...EMPTY_FILTERS, branch: 'CSE', year: 2 });
    await api.savedFilters.save('Music', { ...EMPTY_FILTERS, interests: ['music'] });
    expect((await api.savedFilters.list()).map((s) => s.name)).toEqual(['Music', 'CSE year 2']);
    await as('ananya.kulkarni2@college.edu');
    expect(await api.savedFilters.list()).toEqual([]);
    await as('aarav.joshi1@college.edu');
    await api.savedFilters.remove(id);
    expect((await api.savedFilters.list()).map((s) => s.name)).toEqual(['Music']);
  });
  it('rejects bad names and more than 10', async () => {
    await as('aarav.joshi1@college.edu');
    await expect(api.savedFilters.save('  ', EMPTY_FILTERS)).rejects.toMatchObject({ code: 'invalid_request' });
    await expect(api.savedFilters.save('x'.repeat(31), EMPTY_FILTERS)).rejects.toMatchObject({ code: 'invalid_request' });
    for (let i = 0; i < 10; i++) await api.savedFilters.save(`s${i}`, EMPTY_FILTERS);
    await expect(api.savedFilters.save('one more', EMPTY_FILTERS)).rejects.toMatchObject({ code: 'rate_limited' });
  });
});

describe('demo vibe result', () => {
  it('saves, retakes, validates, and hides across a block', async () => {
    const a = await (async () => { await as('aarav.joshi1@college.edu'); return (await api.auth.getUserId())!; })();
    expect(await api.vibeResult.mine()).toBeNull();
    await api.vibeResult.save('Coder', 'Night Owl');
    await api.vibeResult.save('Music', null);
    expect((await api.vibeResult.mine())?.top_vibe).toBe('Music');
    await expect(api.vibeResult.save('Wizard', null)).rejects.toMatchObject({ code: 'invalid_request' });
    await expect(api.vibeResult.save('Music', 'Music')).rejects.toMatchObject({ code: 'invalid_request' });
    await as('ananya.kulkarni2@college.edu');
    expect((await api.vibeResult.of(a))?.top_vibe).toBe('Music');
    const b = (await api.auth.getUserId())!;
    await as('aarav.joshi1@college.edu');
    await api.safety.block(b);
    await as('ananya.kulkarni2@college.edu');
    expect(await api.vibeResult.of(a)).toBeNull();
  });
});

describe('demo live timer', () => {
  it('validates minutes, expires on heartbeat, and a stale end time never blocks a new session', async () => {
    await as('aarav.joshi1@college.edu');
    await api.presence.recordConsent();
    const c = { lat: 12.8886, lng: 77.5582 };
    await expect(api.presence.setTimer(7)).rejects.toMatchObject({ code: 'invalid_request' });
    expect(await api.presence.setTimer(null)).toBeNull();
    const until = await api.presence.setTimer(60);
    expect(new Date(until!).getTime()).toBeGreaterThan(Date.now() + 59 * 60_000);
    await api.presence.heartbeat(c.lat, c.lng);
    expect((await api.presence.getMine()).is_live).toBe(true);
    expect((await api.presence.getMine()).live_until).toBe(until);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 61 * 60_000);
    await api.presence.heartbeat(c.lat, c.lng);
    expect((await api.presence.getMine()).is_live).toBe(false);
    await api.presence.heartbeat(c.lat, c.lng);
    expect((await api.presence.getMine()).is_live).toBe(false);   // the next heartbeat cannot undo the expiry
    await api.presence.setTimer(null);
    await api.presence.heartbeat(c.lat, c.lng);
    const m = await api.presence.getMine();
    expect(m.is_live).toBe(true);
    expect(m.live_until).toBeNull();
    vi.useRealTimers();
  });
});
