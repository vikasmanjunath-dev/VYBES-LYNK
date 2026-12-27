/**
 * Demo-mode implementation of the circles API. Mirrors the SQL rules in supabase/migrations/20261114000000_p1_circles.sql
 * (limits, roles, blocks, bans, owner succession, hidden circles) so the demo and the e2e tests behave like the real thing.
 */
import { cleanName, tidyMultiline } from '../text';
import { ApiError } from '../errors';
import { CIRCLE_TOPICS, type AdminCircleReport, type Circle, type CircleMember, type CircleRole, type ReportStatus } from '../types';
import type { Api } from './types';

export interface DemoCircle {
  id: string; name: string; description: string; topic: string; created_by: string | null; status: 'active' | 'hidden';
  meet_at: string | null; meet_note: string | null; created_at: string;
  /** Moderator-approved club. */
  official?: boolean;
}
export interface DemoCircleMember { circle_id: string; user_id: string; role: CircleRole; joined_at: string }
export interface DemoCircleReport {
  id: string; circle_id: string; reporter_id: string; reason: string; status: ReportStatus; action: string | null; admin_note: string | null;
  created_at: string; resolved_at: string | null;
}
export interface CircleStore {
  circles: DemoCircle[];
  circleMembers: DemoCircleMember[];
  circleBans: { circle_id: string; user_id: string }[];
  circleReports: DemoCircleReport[];
  circleLog: { user_id: string; kind: string; at: number }[];
}
export interface CircleEnv<Db extends CircleStore> {
  load(): Db; save(): void; delay(): Promise<void>; uuid(): string;
  meId(db: Db): string;
  userName(db: Db, id: string): string | null;
  profile(db: Db, id: string): { full_name: string; avatar_url: string | null; branch: string; year: number } | null;
  isBlockedPair(db: Db, a: string, b: string): boolean;
  isRestricted(db: Db, id: string): boolean;
  isAdmin(db: Db, id: string): boolean;
  /** Admin whose campus covers every target (see adminCan in demoApi). */
  adminCan(db: Db, admin: string, ...targets: (string | null | undefined)[]): boolean;
}

export const CIRCLE_RULES = { maxOwned: 3, maxJoined: 20, maxMembers: 300, createPerDay: 3, actionsPerHour: 60, reportsPerHour: 10 } as const;
const TOPICS = new Set<string>(CIRCLE_TOPICS.map((t) => t.id));

/** A few starter circles for the demo, owned by the first demo students (so the page is not empty). */
export function seedCircles(userIds: string[], now = Date.now()): CircleStore {
  const store = emptyCircleStore();
  const defs: [string, string, string, string][] = [
    ['Robotics and Embedded', 'Build night every Thursday. Arduino, ESP32, drones. All branches welcome.', 'tech', 'Lab 3, bring a laptop'],
    ['Campus Photographers', 'Photo walks, editing tips and a monthly mini exhibition.', 'arts', 'Golden-hour walk'],
    ['Football Sundays', 'Casual 7-a-side on the ground. Any level.', 'sports', 'Main ground'],
    ['Hackathon Hub', 'Find teammates and share ideas for the next hackathon.', 'career', ''],
  ];
  defs.forEach(([name, description, topic, note], i) => {
    const id = `00000000-0000-4000-9000-${String(i + 1).padStart(12, '0')}`;
    const at = new Date(now - (10 - i) * 86400_000).toISOString();
    store.circles.push({ id, name, description, topic, created_by: userIds[i] ?? null, status: 'active', meet_at: null, meet_note: note || null, created_at: at });
    userIds.slice(i, i + 5 + i).forEach((u, j) => store.circleMembers.push({ circle_id: id, user_id: u, role: j === 0 ? 'owner' : 'member', joined_at: at }));
  });
  return store;
}

export function emptyCircleStore(): CircleStore {
  return { circles: [], circleMembers: [], circleBans: [], circleReports: [], circleLog: [] };
}

/** Removes a member with the same succession rule as the trigger: oldest moderator, else oldest member, becomes owner; an empty circle is deleted. */
export function removeMember(db: CircleStore, circle: string, user: string) {
  const was = db.circleMembers.find((m) => m.circle_id === circle && m.user_id === user)?.role ?? null;
  db.circleMembers = db.circleMembers.filter((m) => !(m.circle_id === circle && m.user_id === user));
  if (was !== 'owner') return;
  const next = db.circleMembers.filter((m) => m.circle_id === circle)
    .sort((a, b) => Number(b.role === 'mod') - Number(a.role === 'mod') || a.joined_at.localeCompare(b.joined_at) || a.user_id.localeCompare(b.user_id))[0];
  if (!next) {
    db.circles = db.circles.filter((c) => c.id !== circle);
    db.circleBans = db.circleBans.filter((b) => b.circle_id !== circle);
    db.circleReports = db.circleReports.filter((r) => r.circle_id !== circle);
  } else next.role = 'owner';
}

/** Account deletion: leave every circle (owners hand over), drop my reports and bans. */
export function purgeUserFromCircles(db: CircleStore, user: string) {
  for (const m of db.circleMembers.filter((x) => x.user_id === user)) removeMember(db, m.circle_id, user);
  db.circleReports = db.circleReports.filter((r) => r.reporter_id !== user);
  db.circleBans = db.circleBans.filter((b) => b.user_id !== user);
  db.circleLog = db.circleLog.filter((l) => l.user_id !== user);
  for (const c of db.circles) if ((c as { created_by?: string | null }).created_by === user) (c as { created_by?: string | null }).created_by = null;   // on delete set null
}

export function createCirclesApi<Db extends CircleStore>(env: CircleEnv<Db>): Pick<Api, 'circles'> & { moderation: Pick<Api['moderation'], 'circleReports' | 'actCircle'> } {
  const hourAgo = () => Date.now() - 3600_000;
  function throttle(db: Db, me: string, kind: string, limit: number, windowMs = 3600_000) {
    if (db.circleLog.filter((l) => l.user_id === me && l.kind === kind && l.at > Date.now() - windowMs).length >= limit) throw new ApiError('rate_limited');
    db.circleLog.push({ user_id: me, kind, at: Date.now() });
    db.circleLog = db.circleLog.filter((l) => l.at > Date.now() - 2 * 86400_000);
  }
  const roleOf = (db: Db, circle: string, user: string) => db.circleMembers.find((m) => m.circle_id === circle && m.user_id === user)?.role ?? null;
  const ownerOf = (db: Db, circle: string) => db.circleMembers.find((m) => m.circle_id === circle && m.role === 'owner')?.user_id ?? null;
  const count = (db: Db, circle: string) => db.circleMembers.filter((m) => m.circle_id === circle).length;

  function assertActive(db: Db, me: string) { if (env.isRestricted(db, me)) throw new ApiError('account_restricted'); }

  function view(db: Db, me: string, c: DemoCircle): Circle | null {
    const mine = db.circleMembers.find((m) => m.circle_id === c.id && m.user_id === me);
    const owner = ownerOf(db, c.id);
    if (c.status !== 'active') return null;
    if (!mine && owner && env.isBlockedPair(db, me, owner)) return null;
    const n = count(db, c.id);
    return {
      id: c.id, name: c.name, description: c.description, topic: c.topic as Circle['topic'], member_count: n, meet_at: c.meet_at, meet_note: c.meet_note,
      created_at: c.created_at, is_member: !!mine, my_role: mine?.role ?? null, owner_id: owner, owner_name: owner ? env.userName(db, owner) : null,
      is_full: n >= CIRCLE_RULES.maxMembers, joined_at: mine?.joined_at ?? null,
    };
  }

  const like = (hay: string, q: string) => hay.toLowerCase().includes(q.toLowerCase());

  return {
    circles: {
      async list(filters = {}, page = { limit: 30, offset: 0 }) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const q = cleanName(filters.query ?? '').slice(0, 40);
        let rows = db.circles.map((c) => view(db, me, c)).filter((v): v is Circle => !!v);
        if (filters.mine) rows = rows.filter((r) => r.is_member);
        if (filters.topic) rows = rows.filter((r) => r.topic === filters.topic);
        if (q) rows = rows.filter((r) => like(r.name, q) || like(r.description, q));
        rows.sort((a, b) => filters.mine
          ? (b.joined_at ?? '').localeCompare(a.joined_at ?? '')
          : Number(b.is_member) - Number(a.is_member) || b.member_count - a.member_count || b.created_at.localeCompare(a.created_at));
        const off = Math.min(Math.max(page.offset, 0), 300);
        return rows.slice(off, off + Math.min(Math.max(page.limit, 1), 500));
      },
      async get(id) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const c = db.circles.find((x) => x.id === id);
        return (c && view(db, me, c)) || null;
      },
      async create(d) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const name = cleanName(d.name).slice(0, 80);
        const desc = tidyMultiline(d.description);
        if (name.length < 2 || name.length > 40 || desc.length > 280 || !TOPICS.has(d.topic)) throw new ApiError('invalid_circle');
        throttle(db, me, 'circle_create', CIRCLE_RULES.createPerDay, 86400_000);
        if (db.circleMembers.filter((m) => m.user_id === me && m.role === 'owner').length >= CIRCLE_RULES.maxOwned
            || db.circleMembers.filter((m) => m.user_id === me).length >= CIRCLE_RULES.maxJoined) throw new ApiError('circle_limit');
        if (db.circles.some((c) => c.name.toLowerCase() === name.toLowerCase())) throw new ApiError('name_taken');
        const id = env.uuid();
        db.circles.push({ id, name, description: desc, topic: d.topic, created_by: me, status: 'active', meet_at: null, meet_note: null, created_at: new Date().toISOString() });
        db.circleMembers.push({ circle_id: id, user_id: me, role: 'owner', joined_at: new Date().toISOString() });
        env.save();
        return id;
      },
      async join(id) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        throttle(db, me, 'circle_act', CIRCLE_RULES.actionsPerHour);
        const c = db.circles.find((x) => x.id === id && x.status === 'active');
        if (!c) throw new ApiError('unavailable');
        if (roleOf(db, id, me)) return;
        const owner = ownerOf(db, id);
        if (owner && env.isBlockedPair(db, me, owner)) throw new ApiError('unavailable');
        if (db.circleBans.some((b) => b.circle_id === id && b.user_id === me)) throw new ApiError('circle_banned');
        if (count(db, id) >= CIRCLE_RULES.maxMembers) throw new ApiError('circle_full');
        if (db.circleMembers.filter((m) => m.user_id === me).length >= CIRCLE_RULES.maxJoined) throw new ApiError('circle_limit');
        db.circleMembers.push({ circle_id: id, user_id: me, role: 'member', joined_at: new Date().toISOString() });
        env.save();
      },
      async leave(id) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        throttle(db, me, 'circle_act', CIRCLE_RULES.actionsPerHour);
        removeMember(db, id, me);
        env.save();
      },
      async update(id, p) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        throttle(db, me, 'circle_act', CIRCLE_RULES.actionsPerHour);
        const c = db.circles.find((x) => x.id === id && x.status === 'active');
        const role = c ? roleOf(db, id, me) : null;
        if (!c || !role || role === 'member') throw new ApiError('forbidden');
        const desc = tidyMultiline(p.description);
        const note = p.meet_note ? cleanName(p.meet_note) : null;
        const at = p.meet_at ? new Date(p.meet_at).getTime() : null;
        if (desc.length > 280 || (note?.length ?? 0) > 120 || !TOPICS.has(p.topic)
            || (at !== null && (Number.isNaN(at) || (at < Date.now() - 3600_000 && Math.floor(at / 60_000) !== Math.floor(Date.parse(c.meet_at ?? '') / 60_000)) || at > Date.now() + 90 * 86400_000))) throw new ApiError('invalid_circle');
        c.description = desc; c.meet_note = note; c.meet_at = at === null ? null : new Date(at).toISOString();
        if (role === 'owner') c.topic = p.topic;
        env.save();
      },
      async members(id) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        if (!roleOf(db, id, me)) throw new ApiError('forbidden');
        const out: CircleMember[] = [];
        for (const m of db.circleMembers.filter((x) => x.circle_id === id)) {
          if (m.user_id !== me && (env.isBlockedPair(db, me, m.user_id) || env.isRestricted(db, m.user_id))) continue;
          const p = env.profile(db, m.user_id); if (!p) continue;
          out.push({ user_id: m.user_id, full_name: p.full_name, avatar_url: p.avatar_url, branch: p.branch, year: p.year, role: m.role, joined_at: m.joined_at });
        }
        const rank = (r: CircleRole) => (r === 'owner' ? 0 : r === 'mod' ? 1 : 2);
        return out.sort((a, b) => rank(a.role) - rank(b.role) || a.joined_at.localeCompare(b.joined_at)).slice(0, 100);
      },
      async removeMember(id, userId, ban = true) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        throttle(db, me, 'circle_act', CIRCLE_RULES.actionsPerHour);
        const mine = roleOf(db, id, me); const theirs = roleOf(db, id, userId);
        if (userId === me) throw new ApiError('self_request');
        if (!mine || mine === 'member') throw new ApiError('forbidden');
        if (!theirs) throw new ApiError('not_found');
        if (theirs === 'owner' || (theirs === 'mod' && mine !== 'owner')) throw new ApiError('forbidden');
        removeMember(db, id, userId);
        if (ban && !db.circleBans.some((b) => b.circle_id === id && b.user_id === userId)) db.circleBans.push({ circle_id: id, user_id: userId });
        env.save();
      },
      async setRole(id, userId, role) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        throttle(db, me, 'circle_act', CIRCLE_RULES.actionsPerHour);
        if (roleOf(db, id, me) !== 'owner') throw new ApiError('forbidden');
        if (role !== 'mod' && role !== 'member') throw new ApiError('invalid_circle');
        const target = db.circleMembers.find((m) => m.circle_id === id && m.user_id === userId);
        if (userId === me || !target) throw new ApiError('not_found');
        target.role = role;
        env.save();
      },
      async report(id, reason) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const c = db.circles.find((x) => x.id === id);
        if (!c || !view(db, me, c)) throw new ApiError('unavailable');
        const text = tidyMultiline(reason);
        if (text.length < 3 || text.length > 500) throw new ApiError('invalid_report');
        if (db.circleReports.filter((r) => r.reporter_id === me && new Date(r.created_at).getTime() > hourAgo()).length >= CIRCLE_RULES.reportsPerHour) throw new ApiError('rate_limited');
        if (db.circleReports.some((r) => r.reporter_id === me && r.circle_id === id && r.status === 'open')) throw new ApiError('already_reported');
        db.circleReports.push({ id: env.uuid(), circle_id: id, reporter_id: me, reason: text, status: 'open', action: null, admin_note: null, created_at: new Date().toISOString(), resolved_at: null });
        env.save();
      },
    },
    moderation: {
      async circleReports(status) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        if (!env.isAdmin(db, me)) throw new ApiError('forbidden');
        const rows: AdminCircleReport[] = [];
        for (const r of db.circleReports) {
          if (status !== 'all' && r.status !== status) continue;
          const c = db.circles.find((x) => x.id === r.circle_id); if (!c) continue;
          const owner = ownerOf(db, c.id);
          if (!env.adminCan(db, me, owner, r.reporter_id)) continue;
          rows.push({
            id: r.id, reason: r.reason, created_at: r.created_at, status: r.status, action: r.action, admin_note: r.admin_note,
            reporter_id: r.reporter_id, reporter_name: env.userName(db, r.reporter_id) ?? 'Unknown', circle_id: c.id, circle_name: c.name, circle_status: c.status,
            member_count: count(db, c.id), owner_id: owner, owner_name: owner ? env.userName(db, owner) : null,
            distinct_reporters: new Set(db.circleReports.filter((x) => x.circle_id === c.id).map((x) => x.reporter_id)).size,
          });
        }
        return rows.sort((a, b) => Number(b.status === 'open') - Number(a.status === 'open') || b.created_at.localeCompare(a.created_at)).slice(0, 200);
      },
      async actCircle(reportId, action, note) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        if (!env.isAdmin(db, me)) throw new ApiError('forbidden');
        if (!['dismiss', 'hide', 'restore'].includes(action)) throw new ApiError('invalid_action');
        const r = db.circleReports.find((x) => x.id === reportId);
        const c = r && db.circles.find((x) => x.id === r.circle_id);
        if (!r || !c || !env.adminCan(db, me, ownerOf(db, c.id), r.reporter_id)) throw new ApiError('not_found');
        const n = note ? tidyMultiline(note).slice(0, 500) || null : null;
        const now = new Date().toISOString();
        if (action === 'dismiss') {
          if (r.status === 'open') Object.assign(r, { status: 'dismissed', action: 'dismiss', admin_note: n, resolved_at: now });
        } else if (action === 'hide') {
          c.status = 'hidden';
          for (const x of db.circleReports.filter((y) => y.circle_id === c.id && y.status === 'open')) Object.assign(x, { status: 'actioned', action: 'hide', admin_note: n, resolved_at: now });
        } else {
          c.status = 'active';
          Object.assign(r, { action: 'restore', admin_note: n ?? r.admin_note, resolved_at: now });
        }
        env.save();
      },
    },
  };
}
