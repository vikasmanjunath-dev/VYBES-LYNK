import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';
import { emptyEventStore, pruneEvents } from './demoEvents';

const api = createDemoApi();
const A = 'aarav.joshi1@college.edu';
const B = 'ananya.kulkarni2@college.edu';
const C = 'vihaan.menon3@college.edu';
const D = 'diya.rao4@college.edu';
async function as(email: string) { await api.auth.signIn(email, DEMO_PASSWORD); return (await api.auth.getUserId())!; }
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }
const H = 3600_000;
const draft = (title: string, over: Record<string, unknown> = {}) => ({
  title, category: 'tech' as const, starts_at: new Date(Date.now() + 24 * H).toISOString(), ends_at: null as string | null, venue: '', description: '', capacity: null as number | null, ...over,
});
function patchDb(fn: (db: Record<string, unknown>) => void) {
  const db = JSON.parse(localStorage.getItem('vl-demo-db-v2') ?? '{}'); fn(db);
  localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
  window.dispatchEvent(new StorageEvent('storage', { key: 'vl-demo-db-v2' }));
}
async function connect(x: string, y: string) {
  const idY = await as(y);
  await as(x);
  const c = await api.connections.send(idY);
  await as(y);
  await api.connections.respond(c.id, true);
}
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('events: create and browse', () => {
  it('seeds events, creates a cleaned one, validates, enforces the upcoming cap and the daily throttle', async () => {
    await as(A);
    expect((await api.events.list()).length).toBeGreaterThanOrEqual(3);
    const id = await api.events.create(draft('  Hack\u200b   night ', { venue: ' Block A ', description: 'Line one\n\nLine two\u0007', ends_at: new Date(Date.now() + 27 * H).toISOString(), capacity: 2 }));
    const e = (await api.events.get(id))!;
    expect([e.title, e.venue, e.description, e.is_mine, e.phase, e.capacity]).toEqual(['Hack night', 'Block A', 'Line one\n\nLine two', true, 'upcoming', 2]);
    const bad: [string, Record<string, unknown>][] = [
      ['abc', {}], ['Valid title', { category: 'party' }], ['Valid title', { starts_at: new Date(Date.now() - 2 * H).toISOString() }],
      ['Valid title', { starts_at: new Date(Date.now() + 91 * 24 * H).toISOString() }], ['Valid title', { ends_at: new Date(Date.now() + 37 * H).toISOString() }],
      ['Valid title', { ends_at: new Date(Date.now() + 23 * H).toISOString() }], ['Valid title', { venue: 'v'.repeat(81) }], ['Valid title', { description: 'd'.repeat(401) }],
      ['Valid title', { capacity: 1 }], ['Valid title', { capacity: 1001 }], ['Valid title', { starts_at: 'nope' }],
    ];
    for (const [t, o] of bad) expect(await codeOf(api.events.create(draft(t, o)))).toBe('invalid_event');
    await api.events.create(draft('Second event')); await api.events.create(draft('Third event'));
    expect(await codeOf(api.events.create(draft('Fourth event')))).toBe('event_limit');
    await api.events.cancel(id);
    await api.events.create(draft('Fourth event'));
    expect(await codeOf(api.events.cancel(id, false))).toBe('event_limit');
  });
  it('filters by scope, category and query; wildcards are literal', async () => {
    await as(A);
    const all = await api.events.list();
    expect(all.map((e) => e.starts_at)).toEqual([...all.map((e) => e.starts_at)].sort());
    expect((await api.events.list({ category: 'sports' })).every((e) => e.category === 'sports')).toBe(true);
    expect(await api.events.list({ query: 'zzzz-none' })).toHaveLength(0);
    expect((await api.events.list({ query: 'MIC' })).length).toBeGreaterThan(0);
    expect(await api.events.list({ query: '%' })).toHaveLength(0);
    expect(await api.events.list({ scope: 'going' })).toHaveLength(0);
    expect(await api.events.list({ scope: 'mine' })).toHaveLength(0);
    await api.events.rsvp(all[0]!.id, 'interested');
    expect((await api.events.list({ scope: 'going' })).map((e) => e.id)).toEqual([all[0]!.id]);
    expect((await api.events.list({}, { limit: 1, offset: 0 }))).toHaveLength(1);
  });
});

describe('events: RSVP, capacity, friends going', () => {
  it('counts going / interested, applies capacity, switches, removes, and the host cannot RSVP', async () => {
    const host = await as(B);
    const id = await api.events.create(draft('Tiny meetup', { capacity: 2 }));
    expect(await codeOf(api.events.rsvp(id, 'going'))).toBe('unavailable');
    await as(A); await api.events.rsvp(id, 'going');
    await as(C); await api.events.rsvp(id, 'going');
    await as(D);
    await api.events.rsvp(id, 'going');
    expect(await codeOf(api.events.rsvp(id, 'maybe' as never))).toBe('invalid_action');
    expect([(await api.events.get(id))!.my_rsvp, (await api.events.get(id))!.going_count]).toEqual(['waitlist', 2]);
    await api.events.rsvp(id, 'interested');
    let e = (await api.events.get(id))!;
    expect([e.going_count, e.interested_count, e.my_rsvp]).toEqual([2, 1, 'interested']);
    await as(C); await api.events.rsvp(id, 'interested');
    await as(D); await api.events.rsvp(id, 'going');
    e = (await api.events.get(id))!;
    expect([e.going_count, e.interested_count]).toEqual([2, 1]);
    await api.events.rsvp(id, null);
    expect((await api.events.get(id))!.my_rsvp).toBeNull();
    expect(host).toBeTruthy();
  });
  it('shows only my accepted connections as friends going, and drops them after a block', async () => {
    const aId = await as(A);
    await connect(A, B);
    await as(B);
    const id = await api.events.create(draft('Football friendly'));
    await as(A); await api.events.rsvp(id, 'going');
    await as(C); await api.events.rsvp(id, 'going');
    await as(B); // the host sees counts, friends via own connections
    const hostView = (await api.events.get(id))!;
    expect([hostView.going_count, hostView.friends_going, hostView.friend_names]).toEqual([2, 1, ['Aarav Joshi']]);
    await as(D);
    expect((await api.events.get(id))!.friends_going).toBe(0);
    await as(B);
    await api.safety.block(aId);
    expect((await api.events.get(id))!.friends_going).toBe(0);
  });
});

describe('events: host controls, phases, visibility', () => {
  it('only the host edits; capacity cannot drop below going; cancelled stays visible to RSVPed people only', async () => {
    await as(B);
    const id = await api.events.create(draft('Poetry circle', { capacity: 5 }));
    const patch = (o: Record<string, unknown> = {}) => ({ description: 'd', venue: 'Hall', starts_at: new Date(Date.now() + 25 * H).toISOString(), ends_at: null as string | null, capacity: 5 as number | null, ...o });
    await as(A); await api.events.rsvp(id, 'going');
    await as(C); await api.events.rsvp(id, 'going');
    expect(await codeOf(api.events.update(id, patch()))).toBe('not_found');
    expect(await codeOf(api.events.cancel(id))).toBe('not_found');
    await as(B);
    expect(await codeOf(api.events.update(id, patch({ capacity: 1 })))).toBe('invalid_event');
    expect(await codeOf(api.events.update(id, patch({ starts_at: 'x' })))).toBe('invalid_event');
    await api.events.update(id, patch({ capacity: 2, venue: ' Hall  2 ' }));
    expect(await api.events.get(id)).toMatchObject({ capacity: 2, venue: 'Hall 2' });
    await api.events.cancel(id);
    expect((await api.events.get(id))!.phase).toBe('cancelled');
    expect(await codeOf(api.events.update(id, patch()))).toBe('unavailable');
    await as(A); expect((await api.events.get(id))!.phase).toBe('cancelled');
    expect((await api.events.list()).some((e) => e.id === id)).toBe(false);
    await as(D); expect(await api.events.get(id)).toBeNull();
    expect(await codeOf(api.events.rsvp(id, 'going'))).toBe('unavailable');
    await as(B); await api.events.cancel(id, false);
    await as(D); expect((await api.events.get(id))!.phase).toBe('upcoming');
  });
  it('a started event is live, an ended one drops out of upcoming and cannot be joined', async () => {
    await as(B);
    const id = await api.events.create(draft('Quiz', { starts_at: new Date(Date.now() - 0.5 * H).toISOString(), ends_at: new Date(Date.now() + H).toISOString() }));
    await as(A);
    expect((await api.events.get(id))!.phase).toBe('live');
    await api.events.rsvp(id, 'going');
    patchDb((db) => { const e = (db.events as { id: string; starts_at: string; ends_at: string | null }[]).find((x) => x.id === id)!; e.starts_at = new Date(Date.now() - 5 * H).toISOString(); e.ends_at = new Date(Date.now() - 4 * H).toISOString(); });
    await as(C);
    expect(await api.events.get(id)).toBeNull();
    await as(A);
    expect(await api.events.get(id)).toBeNull();
    await as(B);
    expect((await api.events.get(id))!.phase).toBe('ended');
    expect(await codeOf(api.events.cancel(id))).toBe('unavailable');
    expect((await api.events.list({ scope: 'mine' })).map((e) => e.id)).toContain(id);
  });
  it('blocked pairs and sanctioned hosts hide events; suspended users are locked out', async () => {
    const aId = await as(A);
    const bId = await as(B);
    const id = await api.events.create(draft('Block test'));
    await as(A); await api.safety.block(bId);
    expect(await api.events.get(id)).toBeNull();
    expect(await codeOf(api.events.rsvp(id, 'going'))).toBe('unavailable');
    await as(C); expect(await api.events.get(id)).not.toBeNull();
    patchDb((db) => { (db.sanctions as Record<string, unknown>)[bId] = { status: 'suspended', until: null, note: null }; });
    expect(await api.events.get(id)).toBeNull();
    await as(B);
    expect(await codeOf(api.events.list())).toBe('account_restricted');
    expect(aId).toBeTruthy();
  });
});

describe('events: reports and moderation', () => {
  it('reports validate and dedupe; admin hides, restores and dismisses', async () => {
    await as(B);
    const id = await api.events.create(draft('Sketchy sale'));
    expect(await codeOf(api.events.report(id, 'spam'))).toBe('unavailable');
    await as(A);
    expect(await codeOf(api.events.report(id, 'x'))).toBe('invalid_report');
    await api.events.report(id, '  Looks like  a scam ');
    expect(await codeOf(api.events.report(id, 'Looks like a scam'))).toBe('already_reported');
    expect(await codeOf(api.moderation.eventReports('open'))).toBe('forbidden');
    await as(C); await api.events.report(id, 'Same event, second report');
    await api.auth.signIn(DEMO_ADMIN_EMAIL, DEMO_PASSWORD);
    const open = await api.moderation.eventReports('open');
    expect(open).toHaveLength(2);
    expect(open[0]).toMatchObject({ event_title: 'Sketchy sale', distinct_reporters: 2, event_status: 'active' });
    expect(await codeOf(api.moderation.actEvent(open[0]!.id, 'hide', 'confirmed'))).toBe('ok');
    expect(await api.moderation.eventReports('open')).toHaveLength(0);
    await as(D); expect(await api.events.get(id)).toBeNull();
    await as(B); expect(await api.events.get(id)).toBeNull();
    await api.auth.signIn(DEMO_ADMIN_EMAIL, DEMO_PASSWORD);
    await api.moderation.actEvent(open[0]!.id, 'restore');
    await as(D); expect(await api.events.get(id)).not.toBeNull();
    await as(A);
    await api.events.report(id, 'Again later');
    await api.auth.signIn(DEMO_ADMIN_EMAIL, DEMO_PASSWORD);
    const again = (await api.moderation.eventReports('open'))[0]!;
    await api.moderation.actEvent(again.id, 'dismiss', 'fine');
    expect((await api.moderation.eventReports('dismissed'))[0]).toMatchObject({ status: 'dismissed', admin_note: 'fine' });
    expect(await codeOf(api.moderation.actEvent('nope', 'hide'))).toBe('not_found');
  });
});

describe('events: account deletion and pruning', () => {
  it('deleting the host removes their events and RSVPs', async () => {
    await as(B);
    const id = await api.events.create(draft('Gone soon'));
    await as(A); await api.events.rsvp(id, 'going');
    await as(B); await api.auth.deleteAccount();
    await as(A);
    expect(await api.events.get(id)).toBeNull();
    expect(await api.events.list({ scope: 'going' })).toHaveLength(0);
  });
  it('prunes events that ended 30+ days ago and old resolved reports', () => {
    const now = Date.now(); const day = 86400_000;
    const db = {
      ...emptyEventStore(),
      events: [
        { id: 'old', host_id: 'h', title: 't', description: '', category: 'tech' as const, venue: '', starts_at: new Date(now - 40 * day).toISOString(), ends_at: new Date(now - 39 * day).toISOString(), capacity: null, status: 'active' as const, created_at: '', updated_at: '' },
        { id: 'new', host_id: 'h', title: 't', description: '', category: 'tech' as const, venue: '', starts_at: new Date(now - 10 * day).toISOString(), ends_at: null, capacity: null, status: 'active' as const, created_at: '', updated_at: '' },
      ],
      eventRsvps: [{ event_id: 'old', user_id: 'u', status: 'going' as const, created_at: '' }, { event_id: 'new', user_id: 'u', status: 'going' as const, created_at: '' }],
      eventReports: [
        { id: 'r1', event_id: 'new', reporter_id: 'u', reason: 'x', status: 'dismissed' as const, action: null, admin_note: null, created_at: '', resolved_at: new Date(now - 400 * day).toISOString() },
        { id: 'r2', event_id: 'new', reporter_id: 'v', reason: 'x', status: 'open' as const, action: null, admin_note: null, created_at: '', resolved_at: null },
      ],
    };
    pruneEvents(db, now);
    expect([db.events.map((e) => e.id), db.eventRsvps.map((r) => r.event_id), db.eventReports.map((r) => r.id)]).toEqual([['new'], ['new'], ['r2']]);
  });
});

describe('events: waitlist, check-in, stats and official clubs', () => {
  it('waitlists when full, keeps order, promotes when a seat opens or capacity grows', async () => {
    await as(B);
    const id = await api.events.create(draft('Two seats', { capacity: 2 }));
    await as(A); await api.events.rsvp(id, 'going');
    await as(C); await api.events.rsvp(id, 'going');
    await as(D); await api.events.rsvp(id, 'going');
    expect(await api.events.waitlistPosition(id)).toBe(1);
    await api.events.rsvp(id, 'going');
    expect(await api.events.waitlistPosition(id)).toBe(1);
    await as(A); expect(await api.events.waitlistPosition(id)).toBeNull();
    await api.events.rsvp(id, null);
    await as(D);
    expect((await api.events.get(id))!.my_rsvp).toBe('going');
    await as(A); await api.events.rsvp(id, 'going');
    expect((await api.events.get(id))!.my_rsvp).toBe('waitlist');
    await as(B);
    const e = (await api.events.get(id))!;
    await api.events.update(id, { description: '', venue: '', starts_at: e.starts_at, ends_at: e.ends_at, capacity: 3 });
    await as(A);
    expect((await api.events.get(id))!.my_rsvp).toBe('going');
  });
  it('checks in with the host code inside the window; counts only for the host', async () => {
    await as(B);
    const id = await api.events.create(draft('Check-in demo', { starts_at: new Date(Date.now() + 30 * 60_000).toISOString(), ends_at: new Date(Date.now() + 3 * 3600_000).toISOString() }));
    const code = await api.events.checkinCode(id);
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    await as(A);
    expect(await codeOf(api.events.checkinCode(id))).toBe('not_found');
    expect(await codeOf(api.events.checkin(id, code))).toBe('unavailable');
    await api.events.rsvp(id, 'going');
    expect(await codeOf(api.events.checkin(id, 'WRONG1'))).toBe('invalid_code');
    const at = await api.events.checkin(id, code.toLowerCase());
    expect(await api.events.checkin(id, 'ignored')).toBe(at);
    expect(await codeOf(api.events.stats(id))).toBe('not_found');
    await as(B);
    expect(await api.events.stats(id)).toMatchObject({ going: 1, interested: 0, waitlist: 0, checked_in: 1 });
  });
  it('rejects check-in outside the window', async () => {
    await as(B);
    const id = await api.events.create(draft('Far check-in', { starts_at: new Date(Date.now() + 5 * 24 * 3600_000).toISOString(), ends_at: null }));
    await as(A); await api.events.rsvp(id, 'going');
    expect(await codeOf(api.events.checkin(id, 'AAAAAA'))).toBe('checkin_closed');
  });
  it('official clubs: only moderators mark them, only owners/mods link events, badge and page lists work', async () => {
    const cid = await as(C).then(() => api.circles.create({ name: 'Robotics Club', description: '', topic: 'tech' }));
    expect(await codeOf(api.clubs.setOfficial(cid, true))).toBe('forbidden');
    expect(await api.clubs.official()).toEqual([]);
    await as(DEMO_ADMIN_EMAIL); await api.clubs.setOfficial(cid, true);
    expect((await api.clubs.official()).map((c) => c.name)).toEqual(['Robotics Club']);
    await as(C);
    const ev = await api.events.create(draft('Robotics demo day'));
    await api.events.setClub(ev, cid);
    expect((await api.clubs.events(cid)).map((e) => e.id)).toEqual([ev]);
    expect((await api.events.clubsOf([ev]))[ev]).toEqual({ id: cid, name: 'Robotics Club' });
    await as(D);
    const mine = await api.events.create(draft('Not a club event'));
    expect(await codeOf(api.events.setClub(mine, cid))).toBe('forbidden');
    await as(DEMO_ADMIN_EMAIL); await api.clubs.setOfficial(cid, false);
    expect(await api.events.clubsOf([ev])).toEqual({});
  });
});
