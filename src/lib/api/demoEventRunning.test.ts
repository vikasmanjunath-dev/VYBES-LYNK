import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { createDemoApi, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
beforeEach(async () => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); await api.auth.signIn('aarav.joshi1@college.edu', DEMO_PASSWORD); });
afterEach(() => vi.useRealTimers());

describe('demo event_update on a running event', () => {
  it('lets the host change the venue without moving the start', async () => {
    const starts = new Date(Date.now() + 3600_000).toISOString(), ends = new Date(Date.now() + 8 * 3600_000).toISOString();
    const id = await api.events.create({ title: 'Long hack day', description: '', venue: 'Lab 1', category: 'tech', starts_at: starts, ends_at: ends, capacity: null });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 3 * 3600_000);
    await api.events.update(id, { description: 'bring chargers', venue: 'Lab 2', starts_at: starts, ends_at: ends, capacity: null });
    expect((await api.events.get(id))!.venue).toBe('Lab 2');
    const earlier = new Date(Date.parse(starts) - 3600_000).toISOString();
    await expect(api.events.update(id, { description: '', venue: 'Lab 2', starts_at: earlier, ends_at: ends, capacity: null })).rejects.toMatchObject({ code: 'invalid_event' });
  });
});

describe('demo circle_update after the meet-up has passed', () => {
  it('still saves the description when the meet-up is sent back unchanged', async () => {
    const id = await api.circles.create({ name: 'Past Meet Club', description: '', topic: 'tech' });
    const meet = new Date(Date.now() + 3600_000).toISOString();
    await api.circles.update(id, { description: '', topic: 'tech', meet_at: meet, meet_note: null });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 5 * 3600_000);
    await api.circles.update(id, { description: 'new words', topic: 'tech', meet_at: meet, meet_note: null });
    await expect(api.circles.update(id, { description: 'x', topic: 'tech', meet_at: new Date(Date.now() - 2 * 3600_000).toISOString(), meet_note: null })).rejects.toMatchObject({ code: 'invalid_circle' });
  });
});
