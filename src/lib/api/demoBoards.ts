/**
 * Demo-mode implementation of boards + message reactions. Mirrors supabase/migrations/20261119000000_p8_boards_reactions.sql:
 * limits, expiry, visibility (blocks, sanctions, hidden), mentor-year rule, reports, moderation, one reaction per person per message.
 */
import { ApiError } from '../errors';
import { careerProblem, isCareerKind } from '../career';
import { cleanName, tidyMultiline } from '../text';
import { BOARD_KINDS, BOARD_LIMITS, type AdminBoardReport, type BoardKind, type BoardPost, type ChatReaction, type MessageReaction, type ReportStatus } from '../types';
import type { CircleEnv, CircleStore } from './demoCircles';
import type { Api } from './types';

export interface DemoBoardPost {
  id: string; author_id: string; kind: BoardKind; title: string; details: string; place: string; subject: string; when_at: string | null;
  status: 'open' | 'closed' | 'hidden'; expires_at: string; created_at: string; updated_at: string;
}
export interface DemoBoardReport {
  id: string; post_id: string; reporter_id: string; reason: string; status: ReportStatus; action: string | null; admin_note: string | null;
  created_at: string; resolved_at: string | null;
}
export interface DemoReaction extends ChatReaction { created_at: string }
export interface BoardStore { boardPosts: DemoBoardPost[]; boardReports: DemoBoardReport[]; messageReactions: DemoReaction[] }
export interface BoardEnv<Db extends CircleStore & BoardStore> extends CircleEnv<Db> {
  /** The other person in the accepted connection that holds this message, when I am one of the two; otherwise null. */
  messagePartner(db: Db, me: string, messageId: string): string | null;
  /** Ids of the messages in my accepted conversation with `other`, or null when we are not connected. */
  conversation(db: Db, me: string, other: string): Set<string> | null;
  /** Verified students and moderators may post openings. */
  canPostOpenings(db: Db, me: string): boolean;
}

export const BOARD_RULES = { createPerDay: 5, actionsPerHour: 60, reactsPerHour: 120, reportsPerHour: 10 } as const;
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const KINDS = new Set<string>(BOARD_KINDS.map((k) => k.id));
const REACTIONS = new Set<string>(['like', 'love', 'laugh', 'wow', 'thanks']);
const RIDES = new Set<string>(['ride_offer', 'ride_need', 'canteen_split']);
const NEEDS_SUBJECT = new Set<string>(['notes', 'mentor_offer', 'mentor_ask', 'study_now', 'skill_swap', 'internship', 'referral', 'interview', 'seeking']);

export const emptyBoardStore = (): BoardStore => ({ boardPosts: [], boardReports: [], messageReactions: [] });

/** A few starter posts so the page is not empty in the demo. */
export function seedBoards(userIds: string[], now = Date.now()): BoardStore {
  const store = emptyBoardStore();
  const defs: [BoardKind, string, string, string, string][] = [
    ['lost', 'Blue water bottle', 'Left on a bench near the canteen.', 'Canteen', ''],
    ['ride_offer', 'Heading to the metro after classes', 'Two seats free.', 'Main gate', ''],
    ['notes', 'DBMS unit 3 notes', 'Handwritten, scanned.', '', 'DBMS'],
  ];
  defs.forEach(([kind, title, details, place, subject], i) => {
    const at = now - (i + 1) * HOUR * 2;
    store.boardPosts.push({
      id: `00000000-0000-4000-b100-${String(i + 1).padStart(12, '0')}`, author_id: userIds[i + 1] ?? userIds[0]!, kind, title, details, place, subject,
      when_at: RIDES.has(kind) ? new Date(now + DAY).toISOString() : null, status: 'open', expires_at: new Date(now + 5 * DAY).toISOString(),
      created_at: new Date(at).toISOString(), updated_at: new Date(at).toISOString(),
    });
  });
  return store;
}

/** Account deletion: my posts (with their reports), the reports I made and my reactions go too. */
export function purgeUserFromBoards(db: BoardStore, user: string) {
  const mine = new Set(db.boardPosts.filter((p) => p.author_id === user).map((p) => p.id));
  db.boardPosts = db.boardPosts.filter((p) => !mine.has(p.id));
  db.boardReports = db.boardReports.filter((r) => r.reporter_id !== user && !mine.has(r.post_id));
  db.messageReactions = db.messageReactions.filter((r) => r.user_id !== user);
}

/** As prune_expired does: posts 30 days past expiry (or closed 30 days ago), old resolved reports; plus reactions whose message is gone. */
export function pruneBoards(db: BoardStore & { messages: { id: string }[] }, now = Date.now(), reportDays = 365) {
  const gone = new Set(db.boardPosts.filter((p) => new Date(p.expires_at).getTime() < now - 30 * DAY || (p.status === 'closed' && new Date(p.updated_at).getTime() < now - 30 * DAY)).map((p) => p.id));
  db.boardPosts = db.boardPosts.filter((p) => !gone.has(p.id));
  db.boardReports = db.boardReports.filter((r) => !gone.has(r.post_id) && !(r.status !== 'open' && r.resolved_at && new Date(r.resolved_at).getTime() < now - reportDays * DAY));
  const msgs = new Set(db.messages.map((m) => m.id));
  db.messageReactions = db.messageReactions.filter((r) => msgs.has(r.message_id));
}

export function createBoardsApi<Db extends CircleStore & BoardStore & { messages: { id: string }[] }>(env: BoardEnv<Db>):
  { boards: Omit<Api['boards'], 'votes' | 'vote' | 'photos' | 'setPhoto' | 'removePhoto' | 'photoUrl' | 'mentorMatches'> } & { moderation: Pick<Api['moderation'], 'boardReports' | 'actBoard'>; reactions: Pick<Api['chat'], 'react' | 'reactions'> } {
  /** Records the action; the returned function takes it back (the SQL does this for free: an exception rolls the log row back). */
  function throttle(db: Db, me: string, kind: string, limit: number, windowMs = HOUR): () => void {
    if (db.circleLog.filter((l) => l.user_id === me && l.kind === kind && l.at > Date.now() - windowMs).length >= limit) throw new ApiError('rate_limited');
    const entry = { user_id: me, kind, at: Date.now() };
    db.circleLog.push(entry);
    db.circleLog = db.circleLog.filter((l) => l.at > Date.now() - 2 * DAY);
    return () => { db.circleLog = db.circleLog.filter((l) => l !== entry); };
  }
  const assertActive = (db: Db, me: string) => { if (env.isRestricted(db, me)) throw new ApiError('account_restricted'); };
  const openCount = (db: Db, me: string) => db.boardPosts.filter((p) => p.author_id === me && p.status === 'open' && new Date(p.expires_at).getTime() > Date.now()).length;

  function view(db: Db, me: string, p: DemoBoardPost): BoardPost | null {
    if (env.isRestricted(db, me) || p.status === 'hidden') return null;
    const live = p.status === 'open' && new Date(p.expires_at).getTime() > Date.now();
    const isMine = p.author_id === me;
    if (!isMine && !(live && !env.isRestricted(db, p.author_id) && !env.isBlockedPair(db, me, p.author_id))) return null;
    const a = env.profile(db, p.author_id);
    if (!a) return null;
    return {
      id: p.id, kind: p.kind, title: p.title, details: p.details, place: p.place, subject: p.subject, when_at: p.when_at,
      status: p.status === 'open' && !live ? 'expired' : p.status === 'closed' ? 'closed' : 'open', expires_at: p.expires_at, created_at: p.created_at,
      author_id: p.author_id, author_name: a.full_name, author_avatar: a.avatar_url, author_branch: a.branch, author_year: a.year, is_mine: isMine,
    };
  }

  const like = (hay: string, q: string) => hay.toLowerCase().includes(q.toLowerCase());
  const own = (db: Db, id: string, me: string) => {
    const p = db.boardPosts.find((x) => x.id === id && x.author_id === me && x.status !== 'hidden');
    if (!p) throw new ApiError('not_found');
    return p;
  };

  return {
    boards: {
      async list(filters = {}, page = { limit: 30, offset: 0 }) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const q = cleanName(filters.query ?? '').slice(0, 40);
        const scope = filters.scope ?? 'all';
        let rows = db.boardPosts.map((p) => view(db, me, p)).filter((v): v is BoardPost => !!v);
        rows = rows.filter((r) => (scope === 'mine' ? r.is_mine : r.status === 'open'));
        if (filters.kind) rows = rows.filter((r) => r.kind === filters.kind);
        if (q) rows = rows.filter((r) => like(r.title, q) || like(r.subject, q) || like(r.place, q));
        rows.sort((a, b) => Number(b.status === 'open') - Number(a.status === 'open') || b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));
        const off = Math.min(Math.max(page.offset, 0), 300);
        return rows.slice(off, off + Math.min(Math.max(page.limit, 1), 500));
      },
      async get(id) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const p = db.boardPosts.find((x) => x.id === id);
        return (p && view(db, me, p)) || null;
      },
      async create(d) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const title = cleanName(d.title).slice(0, 120);
        const place = cleanName(d.place).slice(0, 80);
        const subject = cleanName(d.subject).slice(0, 60);
        const details = tidyMultiline(d.details).slice(0, 600);
        const days = d.days ?? BOARD_LIMITS.daysDefault;
        const when = d.when_at ? new Date(d.when_at).getTime() : null;
        if (!KINDS.has(d.kind) || title.length < 4 || title.length > 80 || details.length > 400 || place.length > 40 || subject.length > 30
          || !Number.isInteger(days) || days < 1 || days > BOARD_LIMITS.daysMax
          || (when !== null && (Number.isNaN(when) || !RIDES.has(d.kind) || when < Date.now() - HOUR || when > Date.now() + 30 * DAY))
          || (NEEDS_SUBJECT.has(d.kind) && subject === '')) throw new ApiError('invalid_board_post');
        if (isCareerKind(d.kind)) {
          const bad = careerProblem([title, details, place, subject]);
          if (bad) throw new ApiError(bad);
          if (d.kind === 'internship' && !env.canPostOpenings(db, me)) throw new ApiError('verify_first');
        }
        if (d.kind === 'mentor_offer' && (env.profile(db, me)?.year ?? 0) < BOARD_LIMITS.mentorMinYear) throw new ApiError('mentor_year');
        const undo = throttle(db, me, 'board_create', BOARD_RULES.createPerDay, DAY);
        if (openCount(db, me) >= BOARD_LIMITS.openPosts) { undo(); throw new ApiError('board_limit'); }
        const now = new Date().toISOString();
        const id = env.uuid();
        db.boardPosts.push({
          id, author_id: me, kind: d.kind, title, details, place, subject, when_at: when !== null ? new Date(when).toISOString() : null, status: 'open',
          expires_at: new Date(Date.now() + days * DAY).toISOString(), created_at: now, updated_at: now,
        });
        env.save();
        return id;
      },
      async close(id, closed = true) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const p = own(db, id, me);
        const undo = throttle(db, me, 'board_act', BOARD_RULES.actionsPerHour);
        if (closed) p.status = 'closed';
        else {
          if (new Date(p.expires_at).getTime() <= Date.now()) { undo(); throw new ApiError('unavailable'); }
          if (openCount(db, me) >= BOARD_LIMITS.openPosts) { undo(); throw new ApiError('board_limit'); }
          p.status = 'open';
        }
        p.updated_at = new Date().toISOString();
        env.save();
      },
      async report(id, reason) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        const p = db.boardPosts.find((x) => x.id === id);
        const v = p && view(db, me, p);
        if (!p || !v || v.is_mine) throw new ApiError('unavailable');
        const text = tidyMultiline(reason);
        if (text.length < 3 || text.length > 500) throw new ApiError('invalid_report');
        if (db.boardReports.filter((r) => r.reporter_id === me && new Date(r.created_at).getTime() > Date.now() - HOUR).length >= BOARD_RULES.reportsPerHour) throw new ApiError('rate_limited');
        if (db.boardReports.some((r) => r.reporter_id === me && r.post_id === id && r.status === 'open')) throw new ApiError('already_reported');
        db.boardReports.push({ id: env.uuid(), post_id: id, reporter_id: me, reason: text, status: 'open', action: null, admin_note: null, created_at: new Date().toISOString(), resolved_at: null });
        env.save();
      },
    },

    reactions: {
      async react(messageId, reaction: MessageReaction | null) {
        await env.delay();
        const db = env.load(); const me = env.meId(db); assertActive(db, me);
        if (reaction !== null && !REACTIONS.has(reaction)) throw new ApiError('invalid_action');
        const other = env.messagePartner(db, me, messageId);
        if (!other || env.isBlockedPair(db, me, other) || env.isRestricted(db, other)) throw new ApiError('unavailable');
        throttle(db, me, 'react', BOARD_RULES.reactsPerHour);
        db.messageReactions = db.messageReactions.filter((r) => !(r.message_id === messageId && r.user_id === me));
        if (reaction !== null) db.messageReactions.push({ message_id: messageId, user_id: me, reaction, created_at: new Date().toISOString() });
        env.save();
      },
      async reactions(withId) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        const ids = env.conversation(db, me, withId);
        if (!ids || env.isBlockedPair(db, me, withId)) return [];
        return db.messageReactions.filter((r) => ids.has(r.message_id)).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 500)
          .map(({ message_id, user_id, reaction }) => ({ message_id, user_id, reaction }));
      },
    },

    moderation: {
      async boardReports(status): Promise<AdminBoardReport[]> {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        if (!env.isAdmin(db, me)) throw new ApiError('forbidden');
        return db.boardReports
          .filter((r) => (status === 'all' || r.status === status) && env.adminCan(db, me, db.boardPosts.find((x) => x.id === r.post_id)?.author_id, r.reporter_id))
          .map((r) => {
            const p = db.boardPosts.find((x) => x.id === r.post_id);
            if (!p) return null;
            return {
              id: r.id, reason: r.reason, created_at: r.created_at, status: r.status, action: r.action, admin_note: r.admin_note,
              reporter_id: r.reporter_id, reporter_name: env.userName(db, r.reporter_id) ?? 'Student', post_id: p.id, post_title: p.title, post_kind: p.kind, post_status: p.status,
              author_id: p.author_id, author_name: env.userName(db, p.author_id) ?? 'Student', distinct_reporters: new Set(db.boardReports.filter((x) => x.post_id === r.post_id).map((x) => x.reporter_id)).size,
            };
          })
          .filter((x): x is AdminBoardReport => !!x)
          .sort((a, b) => Number(b.status === 'open') - Number(a.status === 'open') || b.created_at.localeCompare(a.created_at))
          .slice(0, 200);
      },
      async actBoard(reportId, action, note) {
        await env.delay();
        const db = env.load(); const me = env.meId(db);
        if (!env.isAdmin(db, me)) throw new ApiError('forbidden');
        const r = db.boardReports.find((x) => x.id === reportId);
        if (!r || !env.adminCan(db, me, db.boardPosts.find((x) => x.id === r.post_id)?.author_id, r.reporter_id)) throw new ApiError('not_found');
        const n = tidyMultiline(note ?? '').slice(0, 500) || null;
        const p = db.boardPosts.find((x) => x.id === r.post_id);
        const now = new Date().toISOString();
        if (action === 'dismiss') {
          if (r.status === 'open') Object.assign(r, { status: 'dismissed', action: 'dismiss', admin_note: n, resolved_at: now });
        } else if (action === 'hide') {
          if (p) { p.status = 'hidden'; p.updated_at = now; }
          for (const x of db.boardReports.filter((y) => y.post_id === r.post_id && y.status === 'open')) Object.assign(x, { status: 'actioned', action: 'hide', admin_note: n, resolved_at: now });
        } else {
          if (p && p.status === 'hidden') { p.status = 'open'; p.updated_at = now; }
          Object.assign(r, { action: 'restore', admin_note: n ?? r.admin_note, resolved_at: now });
        }
        env.save();
      },
    },
  };
}
