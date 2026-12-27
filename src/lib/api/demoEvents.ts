/**
 * Demo-mode implementation of the campus-events API. Mirrors supabase/migrations/20261117000000_p4_events.sql:
 * limits, phases, visibility (blocks, sanctions, hidden, cancelled), capacity, friends-going (accepted connections only), reports and moderation.
 */
import { ApiError } from '../errors';
import { cleanName, cleanText, feedUnsafe, tidyMultiline } from '../text';
import { EVENT_CATEGORIES, EVENT_LIMITS, type AdminEventReport, type CampusEvent, type EventStats, type EventCategory, type EventPhase, type ReportStatus, type RsvpStatus } from '../types';
import type { CircleEnv, CircleStore } from './demoCircles';
import type { Api } from './types';

export interface DemoEvent {
  id: string; host_id: string; title: string; description: string; category: EventCategory; venue: string; starts_at: string; ends_at: string | null;
  capacity: number | null; status: 'active' | 'cancelled' | 'hidden'; created_at: string; updated_at: string;
  /** Set lazily (like the server default). */
  checkin_code?: string; circle_id?: string | null;
}
export interface DemoRsvp { event_id: string; user_id: string; status: RsvpStatus; created_at: string; checked_in_at?: string | null }
export interface DemoEventReport {
  id: string; event_id: string; reporter_id: string; reason: string; status: ReportStatus; action: string | null; admin_note: string | null;
  created_at: string; resolved_at: string | null;
}
export interface DemoAnnouncement { id: string; circle_id: string; author_id: string; body: string; pinned: boolean; created_at: string; expires_at: string }
export interface EventStore { events: DemoEvent[]; eventRsvps: DemoRsvp[]; eventReports: DemoEventReport[]; clubAnnouncements: DemoAnnouncement[] }
export interface EventEnv<Db extends CircleStore & EventStore> extends CircleEnv<Db> {
  /** Ids of everyone I have an accepted connection with. */
  friends(db: Db, me: string): Set<string>;
}

export const EVENT_RULES = { createPerDay: 5, actionsPerHour: 60, reportsPerHour: 10 } as const;
export const ANNOUNCE_RULES = { perDay: 3, ttlDays: 14, min: 3, max: 280, listLimit: 10 } as const;
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const CATEGORIES = new Set<string>(EVENT_CATEGORIES.map((c) => c.id));

export const emptyEventStore = (): EventStore => ({ events: [], eventRsvps: [], eventReports: [], clubAnnouncements: [] });

/** A few starter events so the page is not empty in the demo. */
export function seedEvents(userIds: string[], now = Date.now()): EventStore {
  const store = emptyEventStore();
  const defs: [string, EventCategory, string, number, number, number | null][] = [
    ['Open-mic night', 'cultural', 'Auditorium', 2, 2, 150],
    ['Intro to hackathons', 'tech', 'Seminar hall 2', 3, 1.5, null],
    ['Inter-branch football', 'sports', 'Main ground', 5, 2, 40],
  ];
  defs.forEach(([title, category, venue, inDays, hours, capacity], i) => {
    const at = now - (i + 1) * HOUR * 3;
    const start = now + inDays * DAY;
    store.events.push({
      id: `00000000-0000-4000-b000-${String(i + 1).padStart(12, '0')}`, host_id: userIds[i + 1] ?? userIds[0]!, title, description: '', category, venue,
      starts_at: new Date(start).toISOString(), ends_at: new Date(start + hours * HOUR).toISOString(), capacity, status: 'active',
      created_at: new Date(at).toISOString(), updated_at: new Date(at).toISOString(),
    });
  });
  return store;
}

const endOf = (e: DemoEvent) => (e.ends_at ? new Date(e.ends_at).getTime() : new Date(e.starts_at).getTime() + 3 * HOUR);

/** Account deletion: hosted events (with their RSVPs and reports), my RSVPs and the reports I made go too. */
export function purgeUserFromEvents(db: EventStore, user: string) {
  const mine = new Set(db.events.filter((e) => e.host_id === user).map((e) => e.id));
  db.events = db.events.filter((e) => !mine.has(e.id));
  db.eventRsvps = db.eventRsvps.filter((r) => r.user_id !== user && !mine.has(r.event_id));
  db.eventReports = db.eventReports.filter((r) => r.reporter_id !== user && !mine.has(r.event_id));
}

/** Pruning, as prune_expired does: events that ended 30+ days ago, and old resolved reports. */
export function pruneEvents(db: EventStore, now = Date.now(), reportDays = 365) {
  const gone = new Set(db.events.filter((e) => endOf(e) < now - 30 * DAY).map((e) => e.id));
  db.events = db.events.filter((e) => !gone.has(e.id));
  db.eventRsvps = db.eventRsvps.filter((r) => !gone.has(r.event_id));
  db.clubAnnouncements = db.clubAnnouncements.filter((a) => new Date(a.expires_at).getTime() > now);
  db.eventReports = db.eventReports.filter((r) => !gone.has(r.event_id) && !(r.status !== 'open' && r.resolved_at && new Date(r.resolved_at).getTime() < now - reportDays * DAY));
}

export function createEventsApi<Db extends CircleStore & EventStore>(env: EventEnv<Db>): Pick<Api, 'events' | 'clubs'> & { moderation: Pick<Api['moderation'], 'eventReports' | 'actEvent'> } {
  function throttle(db: Db, me: string, kind: string, limit: number, windowMs = HOUR) {
    if (db.circleLog.filter((l) => l.user_id === me && l.kind === kind && l.at > Date.now() - windowMs).length >= limit) throw new ApiError('rate_limited');
    db.circleLog.push({ user_id: me, kind, at: Date.now() });
    db.circleLog = db.circleLog.filter((l) => l.at > Date.now() - 2 * DAY);
  }
  const assertActive = (db: Db, me: string) => { if (env.isRestricted(db, me)) throw new ApiError('account_restricted'); };
  const goingCount = (db: Db, id: string) => db.eventRsvps.filter((r) => r.event_id === id && r.status === 'going').length;
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codeOf = (e: DemoEvent) => (e.checkin_code ??= Array.from({ length: 6 }, () => CODE_ALPHABET[Math.floor(Math.random() * 32)]).join(''));
  /** Moves the longest-waiting people up while there is room (same as private.event_promote). */
  function promote(db: Db, id: string) {
    const e = db.events.find((x) => x.id === id);
    if (!e) return;
    const queue = db.eventRsvps.filter((r) => r.event_id === id && r.status === 'waitlist').sort((a, b) => a.created_at.localeCompare(b.created_at) || a.user_id.localeCompare(b.user_id));
    for (const r of queue) {
      if (e.capacity != null && goingCount(db, id) >= e.capacity) break;
      r.status = 'going';
    }
  }
  const isOfficial = (db: Db, circleId: string) => db.circles.some((c) => c.id === circleId && c.status === 'active' && c.official === true);
  const upcomingHosted = (db: Db, me: string) => db.events.filter((e) => e.host_id === me && e.status === 'active' && endOf(e) >= Date.now()).length;

  function phase(e: DemoEvent): EventPhase {
    if (e.status === 'cancelled') return 'cancelled';
    if (endOf(e) < Date.now()) return 'ended';
    return new Date(e.starts_at).getTime() <= Date.now() ? 'live' : 'upcoming';
  }

  function view(db: Db, me: string, e: DemoEvent): CampusEvent | null {
    if (env.isRestricted(db, me) || e.status === 'hidden') return null;
    const mine = db.eventRsvps.find((r) => r.event_id === e.id && r.user_id === me);
    const isHost = e.host_id === me;
    if (!isHost && !(!env.isRestricted(db, e.host_id) && !env.isBlockedPair(db, me, e.host_id) && endOf(e) >= Date.now() && (e.status === 'active' || mine))) return null;
    const host = env.profile(db, e.host_id);
    if (!host) return null;
    const friends = env.friends(db, me);
    const fnames = db.eventRsvps
      .filter((r) => r.event_id === e.id && r.status === 'going' && friends.has(r.user_id) && !env.isBlockedPair(db, me, r.user_id) && !env.isRestricted(db, r.user_id))
      .map((r) => env.profile(db, r.user_id)?.full_name).filter((n): n is string => !!n).sort();
    return {
      id: e.id, title: e.title, description: e.description, category: e.category, venue: e.venue, starts_at: e.starts_at, ends_at: e.ends_at, capacity: e.capacity,
      phase: phase(e), created_at: e.created_at, host_id: e.host_id, host_name: host.full_name, host_avatar: host.avatar_url, is_mine: isHost,
      going_count: goingCount(db, e.id), interested_count: db.eventRsvps.filter((r) => r.event_id === e.id && r.status === 'interested').length,
      my_rsvp: mine?.status ?? null, friends_going: fnames.length, friend_names: fnames.slice(0, 3),
    };
  }

  const like = (hay: string, q: string) => hay.toLowerCase().includes(q.toLowerCase());
  const own = (db: Db, id: string, me: string) => {
    const e = db.events.find((x) => x.id === id && x.host_id === me && x.status !== 'hidden');
    if (!e) throw new ApiError('not_found');
    return e;
  };
  /** Same checks as the SQL: start window, length, text sizes, capacity. */
  function validTimes(starts: string, ends: string | null, kept?: string) {
    const s = new Date(starts).getTime();
    if (Number.isNaN(s) || (s < Date.now() - HOUR && Math.floor(s / 60_000) !== Math.floor(Date.parse(kept ?? '') / 60_000)) || s > Date.now() + EVENT_LIMITS.maxDaysAhead * DAY) return false;
    if (ends == null) return true;
    const e = new Date(ends).getTime();
    return !Number.isNaN(e) && e > s && e <= s + EVENT_LIMITS.maxHours * HOUR;
  }
  const validCapacity = (c: number | null, min: number = EVENT_LIMITS.capacityMin) => c == null || (Number.isInteger(c) && c >= EVENT_LIMITS.capacityMin && c <= EVENT_LIMITS.capacityMax && c >= min);

  return {
    events: {
      async list(filters = {}, page = { limit: 30, offset: 0 }) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const q = cleanName(filters.query ?? '').slice(0, 40);
        const scope = filters.scope ?? 'upcoming';
        let rows = db.events.map((e) => view(db, me, e)).filter((v): v is CampusEvent => !!v);
        rows = rows.filter((r) => (scope === 'mine' ? r.is_mine : scope === 'going' ? r.my_rsvp !== null : r.phase === 'upcoming' || r.phase === 'live'));
        if (filters.category) rows = rows.filter((r) => r.category === filters.category);
        if (q) rows = rows.filter((r) => like(r.title, q) || like(r.venue, q));
        rows.sort((a, b) => (scope === 'mine' ? b.starts_at.localeCompare(a.starts_at) : a.starts_at.localeCompare(b.starts_at)) || a.id.localeCompare(b.id));
        const off = Math.min(Math.max(page.offset, 0), 300);
        return rows.slice(off, off + Math.min(Math.max(page.limit, 1), 500));
      },
      async get(id) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const e = db.events.find((x) => x.id === id);
        return (e && view(db, me, e)) || null;
      },
      async create(d) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const title = cleanName(d.title).slice(0, 120);
        const venue = cleanName(d.venue).slice(0, 160);
        const description = tidyMultiline(d.description).slice(0, 600);
        if (title.length < 4 || title.length > 80 || venue.length > 80 || description.length > 400 || !CATEGORIES.has(d.category)
          || !validTimes(d.starts_at, d.ends_at) || !validCapacity(d.capacity)) throw new ApiError('invalid_event');
        throttle(db, me, 'event_create', EVENT_RULES.createPerDay, DAY);
        if (upcomingHosted(db, me) >= EVENT_LIMITS.upcomingHosted) throw new ApiError('event_limit');
        const now = new Date().toISOString();
        const id = env.uuid();
        db.events.push({
          id, host_id: me, title, description, category: d.category, venue, starts_at: new Date(d.starts_at).toISOString(),
          ends_at: d.ends_at ? new Date(d.ends_at).toISOString() : null, capacity: d.capacity, status: 'active', created_at: now, updated_at: now,
        });
        env.save();
        return id;
      },
      async update(id, p) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const e = own(db, id, me);
        if (e.status === 'cancelled' || endOf(e) < Date.now()) throw new ApiError('unavailable');
        const venue = cleanName(p.venue).slice(0, 160);
        const description = tidyMultiline(p.description).slice(0, 600);
        if (venue.length > 80 || description.length > 400 || !validTimes(p.starts_at, p.ends_at, e.starts_at) || !validCapacity(p.capacity, goingCount(db, id))) throw new ApiError('invalid_event');
        throttle(db, me, 'event_act', EVENT_RULES.actionsPerHour);
        Object.assign(e, {
          description, venue, starts_at: new Date(p.starts_at).toISOString(), ends_at: p.ends_at ? new Date(p.ends_at).toISOString() : null,
          capacity: p.capacity, updated_at: new Date().toISOString(),
        });
        promote(db, id);
        env.save();
      },
      async cancel(id, cancelled = true) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const e = own(db, id, me);
        if (endOf(e) < Date.now()) throw new ApiError('unavailable');
        throttle(db, me, 'event_act', EVENT_RULES.actionsPerHour);
        if (cancelled) e.status = 'cancelled';
        else {
          if (upcomingHosted(db, me) >= EVENT_LIMITS.upcomingHosted) throw new ApiError('event_limit');
          e.status = 'active';
        }
        e.updated_at = new Date().toISOString();
        env.save();
      },
      async rsvp(id, status) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        if (status !== null && status !== 'going' && status !== 'interested') throw new ApiError('invalid_action');
        const e = db.events.find((x) => x.id === id);
        const v = e && view(db, me, e);
        if (!e || !v || v.is_mine) throw new ApiError('unavailable');
        if (status === null) {
          db.eventRsvps = db.eventRsvps.filter((r) => !(r.event_id === id && r.user_id === me));
          promote(db, id);
          env.save();
          return;
        }
        if (v.phase !== 'upcoming' && v.phase !== 'live') throw new ApiError('unavailable');
        promote(db, id);   // a seat may be free without anyone having left through here (deleted account)
        const prev = db.eventRsvps.find((r) => r.event_id === id && r.user_id === me);
        const mine = prev?.status;   // re-read: the promotion may have moved me up
        if (status === 'going' && (mine === 'going' || mine === 'waitlist')) { env.save(); return; }   // already in; the waitlist keeps its order
        const next: RsvpStatus = status === 'going' && e.capacity != null && goingCount(db, id) >= e.capacity ? 'waitlist' : status;
        throttle(db, me, 'event_act', EVENT_RULES.actionsPerHour);
        if (prev) { if (next === 'waitlist' && prev.status !== 'waitlist') prev.created_at = new Date().toISOString(); prev.status = next; if (next !== 'going') prev.checked_in_at = null; }
        else db.eventRsvps.push({ event_id: id, user_id: me, status: next, created_at: new Date().toISOString() });
        if (mine === 'going') promote(db, id);   // going -> interested frees a seat
        env.save();
      },
      async report(id, reason) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const e = db.events.find((x) => x.id === id);
        const v = e && view(db, me, e);
        if (!e || !v || v.is_mine) throw new ApiError('unavailable');
        const text = tidyMultiline(reason);
        if (text.length < 3 || text.length > 500) throw new ApiError('invalid_report');
        if (db.eventReports.filter((r) => r.reporter_id === me && new Date(r.created_at).getTime() > Date.now() - HOUR).length >= EVENT_RULES.reportsPerHour) throw new ApiError('rate_limited');
        if (db.eventReports.some((r) => r.reporter_id === me && r.event_id === id && r.status === 'open')) throw new ApiError('already_reported');
        db.eventReports.push({ id: env.uuid(), event_id: id, reporter_id: me, reason: text, status: 'open', action: null, admin_note: null, created_at: new Date().toISOString(), resolved_at: null });
        env.save();
      },
      async waitlistPosition(id) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        const queue = db.eventRsvps.filter((r) => r.event_id === id && r.status === 'waitlist').sort((a, b) => a.created_at.localeCompare(b.created_at) || a.user_id.localeCompare(b.user_id));
        const i = queue.findIndex((r) => r.user_id === me);
        return i < 0 ? null : i + 1;
      },
      async checkinCode(id) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const e = db.events.find((x) => x.id === id && x.host_id === me && x.status === 'active');
        if (!e) throw new ApiError('not_found');
        const c = codeOf(e);
        env.save();
        return c;
      },
      async checkin(id, code) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        throttle(db, me, 'event_checkin', 12);
        const e = db.events.find((x) => x.id === id && x.status === 'active');
        const r = db.eventRsvps.find((x) => x.event_id === id && x.user_id === me && x.status === 'going');
        if (!e || !r) throw new ApiError('unavailable');
        const now = Date.now();
        if (now < new Date(e.starts_at).getTime() - HOUR || now > endOf(e) + HOUR) throw new ApiError('checkin_closed');
        if (r.checked_in_at) return r.checked_in_at;
        if (code.trim().toUpperCase() !== codeOf(e)) throw new ApiError('invalid_code');
        r.checked_in_at = new Date().toISOString();
        env.save();
        return r.checked_in_at;
      },
      async stats(id): Promise<EventStats> {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        const e = db.events.find((x) => x.id === id);
        if (!e || (e.host_id !== me && !env.adminCan(db, me, e.host_id))) throw new ApiError('not_found');
        const rs = db.eventRsvps.filter((r) => r.event_id === id);
        return {
          going: rs.filter((r) => r.status === 'going').length, interested: rs.filter((r) => r.status === 'interested').length,
          waitlist: rs.filter((r) => r.status === 'waitlist').length, checked_in: rs.filter((r) => r.checked_in_at).length, capacity: e.capacity, phase: phase(e),
        };
      },
      async setClub(id, circleId) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const e = own(db, id, me);
        if (circleId !== null) {
          const role = db.circleMembers.find((m) => m.circle_id === circleId && m.user_id === me)?.role;
          if (!isOfficial(db, circleId) || (role !== 'owner' && role !== 'mod')) throw new ApiError('forbidden');
        }
        e.circle_id = circleId;
        e.updated_at = new Date().toISOString();
        env.save();
      },
      async clubsOf(ids) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        const out: Record<string, { id: string; name: string }> = {};
        for (const id of ids.slice(0, 60)) {
          const e = db.events.find((x) => x.id === id);
          if (!e || !e.circle_id || !view(db, me, e) || !isOfficial(db, e.circle_id)) continue;
          out[id] = { id: e.circle_id, name: db.circles.find((c) => c.id === e.circle_id)!.name };
        }
        return out;
      },
    },

    clubs: {
      async official() {
        await env.delay();
        const db = env.load();
        return db.circles.filter((c) => c.status === 'active' && c.official === true)
          .map((c) => ({ id: c.id, name: c.name, topic: c.topic, member_count: db.circleMembers.filter((m) => m.circle_id === c.id).length }))
          .sort((a, b) => b.member_count - a.member_count || a.name.localeCompare(b.name)).slice(0, 100);
      },
      async events(circleId) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        return db.events.filter((e) => e.circle_id === circleId).map((e) => view(db, me, e))
          .filter((v): v is CampusEvent => !!v && (v.phase === 'upcoming' || v.phase === 'live'))
          .sort((a, b) => a.starts_at.localeCompare(b.starts_at)).slice(0, 20)
          .map((v) => ({ id: v.id, title: v.title, starts_at: v.starts_at, venue: v.venue, category: v.category, going_count: v.going_count, capacity: v.capacity, phase: v.phase }));
      },
      async announcements(circleId) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        if (env.isRestricted(db, me)) throw new ApiError('account_restricted');
        const role = db.circleMembers.find((m) => m.circle_id === circleId && m.user_id === me)?.role ?? null;
        if (!role) throw new ApiError('unavailable');
        if (!db.circles.some((c) => c.id === circleId && c.status === 'active')) return [];
        const now = Date.now();
        return db.clubAnnouncements
          .filter((a) => a.circle_id === circleId && new Date(a.expires_at).getTime() > now && !env.isBlockedPair(db, me, a.author_id))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.created_at.localeCompare(a.created_at)).slice(0, ANNOUNCE_RULES.listLimit)
          .map((a) => ({ id: a.id, body: a.body, pinned: a.pinned, created_at: a.created_at, author_name: env.userName(db, a.author_id) ?? 'Member', can_delete: a.author_id === me || role === 'owner' || role === 'mod' }));
      },
      async announce(circleId, body, pinned = false) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        if (env.isRestricted(db, me)) throw new ApiError('account_restricted');
        const role = db.circleMembers.find((m) => m.circle_id === circleId && m.user_id === me)?.role ?? null;
        if (role !== 'owner' && role !== 'mod') throw new ApiError('forbidden');
        if (!isOfficial(db, circleId)) throw new ApiError('not_official');
        const text = cleanText(body ?? '', true).trim();
        if (text.length < ANNOUNCE_RULES.min || text.length > ANNOUNCE_RULES.max) throw new ApiError('invalid_request');
        if (feedUnsafe(text)) throw new ApiError('contact_info');
        throttle(db, me, 'announce', ANNOUNCE_RULES.perDay, DAY);
        const now = new Date();
        if (pinned) db.clubAnnouncements.forEach((a) => { if (a.circle_id === circleId) a.pinned = false; });
        const id = env.uuid();
        db.clubAnnouncements.push({ id, circle_id: circleId, author_id: me, body: text, pinned, created_at: now.toISOString(), expires_at: new Date(now.getTime() + ANNOUNCE_RULES.ttlDays * DAY).toISOString() });
        env.save();
        return id;
      },
      async noticeFeed() {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        if (env.isRestricted(db, me)) throw new ApiError('account_restricted');
        const now = Date.now();
        return db.clubAnnouncements
          .filter((a) => new Date(a.expires_at).getTime() > now && isOfficial(db, a.circle_id)
            && db.circleMembers.some((m) => m.circle_id === a.circle_id && m.user_id === me) && !env.isBlockedPair(db, me, a.author_id))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.created_at.localeCompare(a.created_at)).slice(0, 5)
          .map((a) => ({ id: a.id, circle_id: a.circle_id, circle_name: db.circles.find((c) => c.id === a.circle_id)!.name, body: a.body, pinned: a.pinned, created_at: a.created_at }));
      },
      async deleteAnnouncement(id) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        const a = db.clubAnnouncements.find((x) => x.id === id);
        if (!a) throw new ApiError('not_found');
        const role = db.circleMembers.find((m) => m.circle_id === a.circle_id && m.user_id === me)?.role ?? null;
        if (!(a.author_id === me || role === 'owner' || role === 'mod' || env.adminCan(db, me, a.author_id))) throw new ApiError('forbidden');
        db.clubAnnouncements = db.clubAnnouncements.filter((x) => x.id !== id);
        env.save();
      },
      async setOfficial(circleId, on) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        if (!env.isAdmin(db, me)) throw new ApiError('forbidden');
        const c = db.circles.find((x) => x.id === circleId && x.status === 'active');
        if (!c || !env.adminCan(db, me, db.circleMembers.find((m) => m.circle_id === c.id && m.role === 'owner')?.user_id)) throw new ApiError('not_found');
        c.official = on;
        env.save();
      },
    },

    moderation: {
      async eventReports(status): Promise<AdminEventReport[]> {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        if (!env.isAdmin(db, me)) throw new ApiError('forbidden');
        return db.eventReports
          .filter((r) => (status === 'all' || r.status === status) && env.adminCan(db, me, db.events.find((x) => x.id === r.event_id)?.host_id, r.reporter_id))
          .map((r) => {
            const e = db.events.find((x) => x.id === r.event_id);
            if (!e) return null;
            return {
              id: r.id, reason: r.reason, created_at: r.created_at, status: r.status, action: r.action, admin_note: r.admin_note,
              reporter_id: r.reporter_id, reporter_name: env.userName(db, r.reporter_id) ?? 'Student', event_id: e.id, event_title: e.title, event_status: e.status,
              host_id: e.host_id, host_name: env.userName(db, e.host_id) ?? 'Student', distinct_reporters: new Set(db.eventReports.filter((x) => x.event_id === r.event_id).map((x) => x.reporter_id)).size,
            };
          })
          .filter((x): x is AdminEventReport => !!x)
          .sort((a, b) => Number(b.status === 'open') - Number(a.status === 'open') || b.created_at.localeCompare(a.created_at))
          .slice(0, 200);
      },
      async actEvent(reportId, action, note) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        if (!env.isAdmin(db, me)) throw new ApiError('forbidden');
        const r = db.eventReports.find((x) => x.id === reportId);
        if (!r || !env.adminCan(db, me, db.events.find((x) => x.id === r.event_id)?.host_id, r.reporter_id)) throw new ApiError('not_found');
        const n = tidyMultiline(note ?? '').slice(0, 500) || null;
        const e = db.events.find((x) => x.id === r.event_id);
        const now = new Date().toISOString();
        if (action === 'dismiss') {
          if (r.status === 'open') Object.assign(r, { status: 'dismissed', action: 'dismiss', admin_note: n, resolved_at: now });
        } else if (action === 'hide') {
          if (e) { e.status = 'hidden'; e.updated_at = now; }
          for (const x of db.eventReports.filter((y) => y.event_id === r.event_id && y.status === 'open')) Object.assign(x, { status: 'actioned', action: 'hide', admin_note: n, resolved_at: now });
        } else {
          if (e && e.status === 'hidden') { e.status = 'active'; e.updated_at = now; }
          Object.assign(r, { action: 'restore', admin_note: n ?? r.admin_note, resolved_at: now });
        }
        env.save();
      },
    },
  };
}
