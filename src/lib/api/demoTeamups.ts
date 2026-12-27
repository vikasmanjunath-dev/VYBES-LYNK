/**
 * Demo-mode implementation of the team-up API. Mirrors supabase/migrations/20261116000000_p3_teamups.sql:
 * limits, visibility (blocks, sanctions, expiry, hidden), fill/reopen, author-only responses, team visibility, reports and moderation.
 */
import { ApiError } from '../errors';
import { cleanName, tidyMultiline } from '../text';
import { TEAMUP_LIMITS, type AdminTeamupReport, type ReportStatus, type ResponseStatus, type Teamup, type TeamupKind, type TeamupMember, type TeamupResponse } from '../types';
import type { CircleEnv, CircleStore } from './demoCircles';
import type { Api } from './types';

export interface DemoTeamup {
  id: string; author_id: string; kind: TeamupKind; title: string; details: string; subject: string; slots: number;
  status: 'open' | 'filled' | 'closed' | 'hidden'; expires_at: string; created_at: string; updated_at: string;
}
export interface DemoTeamupResponse { teamup_id: string; user_id: string; note: string; status: ResponseStatus; created_at: string }
export interface DemoTeamupReport {
  id: string; teamup_id: string; reporter_id: string; reason: string; status: ReportStatus; action: string | null; admin_note: string | null;
  created_at: string; resolved_at: string | null;
}
export interface TeamupStore {
  teamups: DemoTeamup[];
  teamupResponses: DemoTeamupResponse[];
  teamupReports: DemoTeamupReport[];
}
export type TeamupEnv<Db extends CircleStore & TeamupStore> = CircleEnv<Db>;

export const TEAMUP_RULES = { createPerDay: 5, appliesPerDay: 20, pendingApps: 10, actionsPerHour: 60, reportsPerHour: 10 } as const;
const DAY = 86400_000;

export const emptyTeamupStore = (): TeamupStore => ({ teamups: [], teamupResponses: [], teamupReports: [] });

/** A few starter posts so the page is not empty in the demo. */
export function seedTeamups(userIds: string[], now = Date.now()): TeamupStore {
  const store = emptyTeamupStore();
  const defs: [TeamupKind, string, string, string, number][] = [
    ['study', 'DSA revision before the internals', 'Two hours after class, graphs and DP. Bring problems you got stuck on.', 'DSA', 3],
    ['project', 'Hackathon team: smart campus IoT', 'Need one front-end and one embedded person. We already have the idea.', 'IoT', 2],
    ['study', 'Engineering Maths II doubts group', '', 'Maths', 4],
  ];
  defs.forEach(([kind, title, details, subject, slots], i) => {
    const at = new Date(now - (i + 1) * 3600_000 * 5).toISOString();
    store.teamups.push({
      id: `00000000-0000-4000-a000-${String(i + 1).padStart(12, '0')}`, author_id: userIds[i + 1] ?? userIds[0]!, kind, title, details, subject, slots,
      status: 'open', expires_at: new Date(now + (10 - i) * DAY).toISOString(), created_at: at, updated_at: at,
    });
  });
  return store;
}

/** Account deletion: posts and responses go with the account; reports I made go too. */
export function purgeUserFromTeamups(db: CircleStore & TeamupStore, user: string) {
  const mine = new Set(db.teamups.filter((t) => t.author_id === user).map((t) => t.id));
  db.teamups = db.teamups.filter((t) => !mine.has(t.id));
  db.teamupResponses = db.teamupResponses.filter((r) => r.user_id !== user && !mine.has(r.teamup_id));
  db.teamupReports = db.teamupReports.filter((r) => r.reporter_id !== user && !mine.has(r.teamup_id));
}

/** Pruning, as prune_expired does: posts that ended 30+ days ago, and old resolved reports. */
export function pruneTeamups(db: TeamupStore, now = Date.now(), reportDays = 365) {
  const gone = new Set(db.teamups.filter((t) => new Date(t.expires_at).getTime() < now - 30 * DAY || (t.status === 'closed' && new Date(t.updated_at).getTime() < now - 30 * DAY)).map((t) => t.id));
  db.teamups = db.teamups.filter((t) => !gone.has(t.id));
  db.teamupResponses = db.teamupResponses.filter((r) => !gone.has(r.teamup_id));
  db.teamupReports = db.teamupReports.filter((r) => !gone.has(r.teamup_id) && !(r.status !== 'open' && r.resolved_at && new Date(r.resolved_at).getTime() < now - reportDays * DAY));
}

export function createTeamupsApi<Db extends CircleStore & TeamupStore>(env: TeamupEnv<Db>): Pick<Api, 'teamups'> & { moderation: Pick<Api['moderation'], 'teamupReports' | 'actTeamup'> } {
  function throttle(db: Db, me: string, kind: string, limit: number, windowMs = 3600_000) {
    if (db.circleLog.filter((l) => l.user_id === me && l.kind === kind && l.at > Date.now() - windowMs).length >= limit) throw new ApiError('rate_limited');
    db.circleLog.push({ user_id: me, kind, at: Date.now() });
    db.circleLog = db.circleLog.filter((l) => l.at > Date.now() - 2 * DAY);
  }
  const assertActive = (db: Db, me: string) => { if (env.isRestricted(db, me)) throw new ApiError('account_restricted'); };
  const accepted = (db: Db, id: string) => db.teamupResponses.filter((r) => r.teamup_id === id && r.status === 'accepted').length;
  const myResp = (db: Db, id: string, user: string) => db.teamupResponses.find((r) => r.teamup_id === id && r.user_id === user);
  const expired = (t: DemoTeamup) => new Date(t.expires_at).getTime() <= Date.now();
  const openCount = (db: Db, me: string) => db.teamups.filter((t) => t.author_id === me && (t.status === 'open' || t.status === 'filled') && !expired(t)).length;
  const hidden = (db: Db, viewer: string, other: string) => env.isBlockedPair(db, viewer, other) || env.isRestricted(db, other);

  /** open <-> filled follows the number of accepted people; closed / hidden are left alone. */
  function recount(db: Db, t: DemoTeamup) {
    if (t.status === 'open' || t.status === 'filled') t.status = accepted(db, t.id) >= t.slots ? 'filled' : 'open';
    t.updated_at = new Date().toISOString();
  }

  function view(db: Db, me: string, t: DemoTeamup): Teamup | null {
    if (env.isRestricted(db, me) || t.status === 'hidden') return null;
    const mine = t.author_id === me;
    const live = !expired(t) && (t.status === 'open' || t.status === 'filled');
    if (!mine && !(live && !env.isRestricted(db, t.author_id) && !env.isBlockedPair(db, me, t.author_id))) return null;
    const a = env.profile(db, t.author_id);
    if (!a) return null;
    const r = myResp(db, t.id, me);
    return {
      id: t.id, kind: t.kind, title: t.title, details: t.details, subject: t.subject, slots: t.slots, accepted_count: accepted(db, t.id),
      status: (t.status === 'open' || t.status === 'filled') && expired(t) ? 'expired' : (t.status as Teamup['status']),
      expires_at: t.expires_at, created_at: t.created_at, author_id: t.author_id, author_name: a.full_name, author_avatar: a.avatar_url,
      author_branch: a.branch, author_year: a.year, is_mine: mine, my_response: r?.status ?? null,
      pending_count: mine ? db.teamupResponses.filter((x) => x.teamup_id === t.id && x.status === 'pending' && !hidden(db, me, x.user_id)).length : null,
    };
  }

  const like = (hay: string, q: string) => hay.toLowerCase().includes(q.toLowerCase());
  const own = (db: Db, id: string, me: string) => {
    const t = db.teamups.find((x) => x.id === id && x.author_id === me && x.status !== 'hidden');
    if (!t) throw new ApiError('not_found');
    return t;
  };

  return {
    teamups: {
      async list(filters = {}, page = { limit: 30, offset: 0 }) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const q = cleanName(filters.query ?? '').slice(0, 40);
        let rows = db.teamups.map((t) => view(db, me, t)).filter((v): v is Teamup => !!v);
        if (filters.mine) rows = rows.filter((r) => r.is_mine || r.my_response === 'pending' || r.my_response === 'accepted');
        else rows = rows.filter((r) => r.status === 'open' || r.status === 'filled');
        if (filters.kind) rows = rows.filter((r) => r.kind === filters.kind);
        if (q) rows = rows.filter((r) => like(r.title, q) || like(r.subject, q));
        rows.sort((a, b) => Number(b.is_mine) - Number(a.is_mine) || Number(b.status === 'open') - Number(a.status === 'open') || b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));
        const off = Math.min(Math.max(page.offset, 0), 300);
        return rows.slice(off, off + Math.min(Math.max(page.limit, 1), 500));
      },
      async get(id) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const t = db.teamups.find((x) => x.id === id);
        return (t && view(db, me, t)) || null;
      },
      async create(d) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const title = cleanName(d.title).slice(0, 120);
        const details = tidyMultiline(d.details).slice(0, 600);
        const subject = cleanName(d.subject).slice(0, 60);
        const days = Math.min(Math.max(Math.trunc(d.days || TEAMUP_LIMITS.daysDefault), 1), TEAMUP_LIMITS.daysMax);
        if (!['study', 'project'].includes(d.kind) || title.length < 4 || title.length > 80 || details.length > 400 || subject.length > 30
          || !Number.isInteger(d.slots) || d.slots < 1 || d.slots > TEAMUP_LIMITS.slotsMax) throw new ApiError('invalid_teamup');
        throttle(db, me, 'teamup_create', TEAMUP_RULES.createPerDay, DAY);
        if (openCount(db, me) >= TEAMUP_LIMITS.openPosts) throw new ApiError('teamup_limit');
        const now = new Date().toISOString();
        const id = env.uuid();
        db.teamups.push({ id, author_id: me, kind: d.kind, title, details, subject, slots: d.slots, status: 'open', expires_at: new Date(Date.now() + days * DAY).toISOString(), created_at: now, updated_at: now });
        env.save();
        return id;
      },
      async update(id, p) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const t = own(db, id, me);
        const details = tidyMultiline(p.details).slice(0, 600);
        if (details.length > 400 || !Number.isInteger(p.slots) || p.slots < Math.max(accepted(db, id), 1) || p.slots > TEAMUP_LIMITS.slotsMax) throw new ApiError('invalid_teamup');
        throttle(db, me, 'teamup_act', TEAMUP_RULES.actionsPerHour);
        t.details = details; t.slots = p.slots; recount(db, t);
        env.save();
      },
      async close(id, closed = true) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const t = own(db, id, me);
        throttle(db, me, 'teamup_act', TEAMUP_RULES.actionsPerHour);
        if (closed) { t.status = 'closed'; t.updated_at = new Date().toISOString(); }
        else {
          if (expired(t)) throw new ApiError('expired');
          if (openCount(db, me) >= TEAMUP_LIMITS.openPosts) throw new ApiError('teamup_limit');
          t.status = 'open'; recount(db, t);
        }
        env.save();
      },
      async respond(id, note) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const t = db.teamups.find((x) => x.id === id);
        const v = t && view(db, me, t);
        if (!t || !v || v.is_mine || v.status === 'closed' || v.status === 'expired') throw new ApiError('unavailable');
        const text = cleanName(note);
        if (text.length > 200) throw new ApiError('invalid_teamup');
        if (v.status === 'filled') throw new ApiError('team_full');
        const prev = myResp(db, id, me);
        if (prev && prev.status !== 'withdrawn') throw new ApiError('already_applied');
        if (db.teamupResponses.filter((r) => r.user_id === me && r.status === 'pending').length >= TEAMUP_RULES.pendingApps) throw new ApiError('too_many_pending');
        throttle(db, me, 'teamup_apply', TEAMUP_RULES.appliesPerDay, DAY);
        if (prev) { prev.status = 'pending'; prev.note = text; }
        else db.teamupResponses.push({ teamup_id: id, user_id: me, note: text, status: 'pending', created_at: new Date().toISOString() });
        env.save();
      },
      async withdraw(id) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const r = myResp(db, id, me);
        if (!r || (r.status !== 'pending' && r.status !== 'accepted')) throw new ApiError('not_found');
        r.status = 'withdrawn';
        const t = db.teamups.find((x) => x.id === id); if (t) recount(db, t);
        env.save();
      },
      async responses(id): Promise<TeamupResponse[]> {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        own(db, id, me);
        const order = (s: string) => (s === 'pending' ? 0 : s === 'accepted' ? 1 : 2);
        return db.teamupResponses
          .filter((r) => r.teamup_id === id && r.status !== 'withdrawn' && !hidden(db, me, r.user_id))
          .map((r) => { const p = env.profile(db, r.user_id); return p ? { user_id: r.user_id, full_name: p.full_name, avatar_url: p.avatar_url, branch: p.branch, year: p.year, note: r.note, status: r.status, created_at: r.created_at } : null; })
          .filter((x): x is TeamupResponse => !!x)
          .sort((a, b) => order(a.status) - order(b.status) || a.created_at.localeCompare(b.created_at) || a.user_id.localeCompare(b.user_id));
      },
      async decide(id, userId, accept) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const t = own(db, id, me);
        const r = myResp(db, id, userId);
        if (!r || (r.status !== 'pending' && r.status !== 'accepted') || hidden(db, me, userId)) throw new ApiError('not_found');
        throttle(db, me, 'teamup_act', TEAMUP_RULES.actionsPerHour);
        if (accept) {
          if (r.status === 'accepted') return;
          if (t.status === 'closed' || expired(t)) throw new ApiError('unavailable');
          if (accepted(db, id) >= t.slots) throw new ApiError('team_full');
          r.status = 'accepted';
        } else r.status = 'declined';
        recount(db, t);
        env.save();
      },
      async team(id): Promise<TeamupMember[]> {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const t = db.teamups.find((x) => x.id === id);
        const v = t && view(db, me, t);
        if (!t || !v || !(v.is_mine || v.my_response === 'accepted')) throw new ApiError('not_found');
        const ids = [t.author_id, ...db.teamupResponses.filter((r) => r.teamup_id === id && r.status === 'accepted').map((r) => r.user_id)];
        return ids.filter((u) => u === me || !hidden(db, me, u))
          .map((u) => { const p = env.profile(db, u); return p ? { user_id: u, full_name: p.full_name, avatar_url: p.avatar_url, branch: p.branch, year: p.year, is_author: u === t.author_id } : null; })
          .filter((x): x is TeamupMember => !!x)
          .sort((a, b) => Number(b.is_author) - Number(a.is_author) || a.full_name.localeCompare(b.full_name) || a.user_id.localeCompare(b.user_id));
      },
      async report(id, reason) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const t = db.teamups.find((x) => x.id === id);
        const v = t && view(db, me, t);
        if (!t || !v || v.is_mine) throw new ApiError('unavailable');
        const text = tidyMultiline(reason);
        if (text.length < 3 || text.length > 500) throw new ApiError('invalid_report');
        if (db.teamupReports.filter((r) => r.reporter_id === me && new Date(r.created_at).getTime() > Date.now() - 3600_000).length >= TEAMUP_RULES.reportsPerHour) throw new ApiError('rate_limited');
        if (db.teamupReports.some((r) => r.reporter_id === me && r.teamup_id === id && r.status === 'open')) throw new ApiError('already_reported');
        db.teamupReports.push({ id: env.uuid(), teamup_id: id, reporter_id: me, reason: text, status: 'open', action: null, admin_note: null, created_at: new Date().toISOString(), resolved_at: null });
        env.save();
      },
    },

    moderation: {
      async teamupReports(status): Promise<AdminTeamupReport[]> {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        if (!env.isAdmin(db, me)) throw new ApiError('forbidden');
        return db.teamupReports
          .filter((r) => (status === 'all' || r.status === status) && env.adminCan(db, me, db.teamups.find((x) => x.id === r.teamup_id)?.author_id, r.reporter_id))
          .map((r) => {
            const t = db.teamups.find((x) => x.id === r.teamup_id);
            if (!t) return null;
            return {
              id: r.id, reason: r.reason, created_at: r.created_at, status: r.status, action: r.action, admin_note: r.admin_note,
              reporter_id: r.reporter_id, reporter_name: env.userName(db, r.reporter_id) ?? 'Student', teamup_id: t.id, teamup_title: t.title,
              teamup_status: (t.status === 'filled' ? 'filled' : t.status) as AdminTeamupReport['teamup_status'], author_id: t.author_id,
              author_name: env.userName(db, t.author_id) ?? 'Student', distinct_reporters: new Set(db.teamupReports.filter((x) => x.teamup_id === r.teamup_id).map((x) => x.reporter_id)).size,
            };
          })
          .filter((x): x is AdminTeamupReport => !!x)
          .sort((a, b) => Number(b.status === 'open') - Number(a.status === 'open') || b.created_at.localeCompare(a.created_at))
          .slice(0, 200);
      },
      async actTeamup(reportId, action, note) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        if (!env.isAdmin(db, me)) throw new ApiError('forbidden');
        const r = db.teamupReports.find((x) => x.id === reportId);
        if (!r || !env.adminCan(db, me, db.teamups.find((x) => x.id === r.teamup_id)?.author_id, r.reporter_id)) throw new ApiError('not_found');
        const n = tidyMultiline(note ?? '').slice(0, 500) || null;
        const t = db.teamups.find((x) => x.id === r.teamup_id);
        const now = new Date().toISOString();
        if (action === 'dismiss') {
          if (r.status === 'open') Object.assign(r, { status: 'dismissed', action: 'dismiss', admin_note: n, resolved_at: now });
        } else if (action === 'hide') {
          if (t) t.status = 'hidden';
          for (const x of db.teamupReports.filter((y) => y.teamup_id === r.teamup_id && y.status === 'open')) Object.assign(x, { status: 'actioned', action: 'hide', admin_note: n, resolved_at: now });
        } else {
          if (t && t.status === 'hidden') { t.status = 'open'; recount(db, t); }
          Object.assign(r, { action: 'restore', admin_note: n ?? r.admin_note, resolved_at: now });
        }
        env.save();
      },
    },
  };
}
