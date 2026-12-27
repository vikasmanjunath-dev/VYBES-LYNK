import { ApiError } from '../errors';
import { cleanText, feedUnsafe } from '../text';
export { feedUnsafe };
import type { AdminFeedPending, AdminFeedReport, FeedDraft, FeedKind, FeedPost, StoryMood } from '../types';
import { STORY_MOODS } from '../types';

/** The campus feed in demo mode: same rules as the SQL (see supabase/migrations/20261205000000_campus_feed.sql). State lives in localStorage so two tabs see each other. */
interface Row {
  id: string; kind: FeedKind; author_id: string; body: string; options: string[] | null; mood: StoryMood | null;
  status: FeedPost['status']; created_at: string; expires_at: string; decision_note: string | null;
}
interface Report { id: string; post_id: string; reporter_id: string; reason: string; status: 'open' | 'dismissed' | 'actioned'; action: string | null; admin_note: string | null; created_at: string }
export interface FeedState {
  posts: Row[]; votes: { post_id: string; user_id: string; option: number }[]; hearts: { post_id: string; user_id: string }[];
  reports: Report[]; reveals: { post_id: string; admin_id: string; note: string; at: string }[]; log: { user_id: string; kind: string; at: number }[]; seeded: boolean;
}
export interface FeedUser { id: string; full_name: string; avatar_url: string | null; branch: string; year: number; created_at: string }
export interface FeedEnv { meId: string; users: FeedUser[]; isAdmin: boolean; can(...targets: string[]): boolean; blocked(a: string, b: string): boolean }

const KEY = 'vl-demo-feed';
const H = 3_600_000, D = 24 * H;
export const emptyFeed = (): FeedState => ({ posts: [], votes: [], hearts: [], reports: [], reveals: [], log: [], seeded: false });
export function loadFeed(): FeedState {
  const s = emptyFeed();
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? '') as Record<string, unknown>;
    const rows = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'object' && x !== null) : []) as never[];
    for (const k of ['posts', 'votes', 'hearts', 'reports', 'reveals', 'log'] as const) s[k] = rows(o[k]);
    s.seeded = o.seeded === true;
  } catch { /* empty */ }
  return s;
}
// the 'off' switch shares the key: a late write must not turn the feed back on
export function saveFeed(s: FeedState): void { try { if (localStorage.getItem(KEY) === 'off') return; localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* quota */ } }
export function resetFeed(): void { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

const clean = (t: string | undefined, keepNl = false): string => cleanText(t ?? '', keepNl).replace(keepNl ? /[ \t]+/g : /\s+/g, ' ').trim();

function seed(s: FeedState, users: FeedUser[]): void {
  if (s.seeded) return;
  s.seeded = true;
  const now = Date.now();
  const u = users.filter((x) => x.id !== users[users.length - 1]?.id);
  const mk = (kind: FeedKind, n: number, body: string, extra: Partial<Row> = {}) => {
    const a = u[n % Math.max(u.length, 1)]; if (!a) return;
    s.posts.push({ id: `feed-seed-${s.posts.length + 1}`, kind, author_id: a.id, body, options: null, mood: null, status: 'active', created_at: new Date(now - (s.posts.length + 1) * H).toISOString(),
      expires_at: new Date(now + (kind === 'story' ? 20 * H : 5 * D)).toISOString(), decision_note: null, ...extra });
  };
  mk('story', 2, 'Library 3rd floor is empty and the AC works. You are welcome.', { mood: 'ocean' });
  mk('story', 3, 'Who else is running at 6 am tomorrow? Ground, near the main gate.', { mood: 'sunrise' });
  mk('poll', 4, 'Best canteen item?', { options: ['Masala dosa', 'Veg puff', 'Filter coffee'] });
  mk('confession', 5, 'I pretend to understand every lecture on data structures and then re-learn it all at 2 am.');
  mk('confession', 6, 'I have been using the library only for the free Wi-Fi for two years.');
}

function visible(env: FeedEnv, p: Row): boolean {
  if (p.author_id === env.meId) return ['pending', 'active', 'rejected'].includes(p.status) && Date.parse(p.expires_at) > Date.now() - 2 * D;
  if (p.status !== 'active' || Date.parse(p.expires_at) <= Date.now()) return false;
  return p.kind === 'confession' || !env.blocked(env.meId, p.author_id);
}

function throttle(s: FeedState, env: FeedEnv, kind: string, limit: number, windowMs: number): void {
  const now = Date.now();
  s.log = s.log.filter((l) => now - l.at < 2 * D);
  if (s.log.filter((l) => l.user_id === env.meId && l.kind === kind && now - l.at < windowMs).length >= limit) throw new ApiError('rate_limited');
  s.log.push({ user_id: env.meId, kind, at: now });
}

function shape(s: FeedState, env: FeedEnv, p: Row): FeedPost {
  const a = env.users.find((x) => x.id === p.author_id);
  const anon = p.kind === 'confession';
  const mine = p.author_id === env.meId;
  const my = s.votes.find((v) => v.post_id === p.id && v.user_id === env.meId);
  const showCounts = p.kind === 'poll' && (mine || Date.parse(p.expires_at) <= Date.now() || !!my);
  return {
    id: p.id, kind: p.kind, body: p.body, options: p.options, mood: p.mood, status: p.status, created_at: p.created_at, expires_at: p.expires_at,
    author_id: anon ? null : p.author_id, author_name: anon ? null : a?.full_name ?? null, author_avatar: anon ? null : a?.avatar_url ?? null,
    author_branch: anon ? null : a?.branch ?? null, author_year: anon ? null : a?.year ?? null, is_mine: mine,
    hearts: s.hearts.filter((h) => h.post_id === p.id).length, hearted: s.hearts.some((h) => h.post_id === p.id && h.user_id === env.meId),
    my_vote: my?.option ?? null,
    counts: showCounts ? (p.options ?? []).map((_, i) => s.votes.filter((v) => v.post_id === p.id && v.option === i).length) : null,
  };
}

export function feedList(env: FeedEnv, kind?: FeedKind, page = { limit: 30, offset: 0 }): FeedPost[] {
  const s = loadFeed(); seed(s, env.users); saveFeed(s);
  return s.posts.filter((p) => (!kind || p.kind === kind) && visible(env, p)).map((p) => shape(s, env, p))
    .sort((a, b) => Number(b.is_mine && b.status !== 'active') - Number(a.is_mine && a.status !== 'active') || b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id))
    .slice(Math.min(Math.max(page.offset, 0), 200), Math.min(Math.max(page.offset, 0), 200) + Math.min(Math.max(page.limit, 1), 50));
}

export function feedPost(env: FeedEnv, d: FeedDraft): string {
  const me = env.users.find((u) => u.id === env.meId);
  if (!me) throw new ApiError('not_authenticated');
  const body = clean(d.body, true);
  if (Date.now() - Date.parse(me.created_at) < D) throw new ApiError('too_new');
  let options: string[] | null = null; let status: Row['status'] = 'active'; let expires = Date.now();
  if (d.kind === 'story') {
    if (body.length < 1 || body.length > 200 || !d.mood || !STORY_MOODS.includes(d.mood)) throw new ApiError('invalid_request');
    expires += D;
  } else if (d.kind === 'confession') {
    if (body.length < 10 || body.length > 400) throw new ApiError('invalid_request');
    status = 'pending'; expires += 7 * D;
  } else if (d.kind === 'poll') {
    const days = d.days ?? 1;
    options = (d.options ?? []).map((o) => clean(o).slice(0, 60)).filter(Boolean);
    if (body.length < 5 || body.length > 120 || ![1, 3, 7].includes(days) || options.length < 2 || options.length > 4 || options.some((o) => o.length > 40)
      || new Set(options.map((o) => o.toLowerCase())).size !== options.length) throw new ApiError('invalid_request');
    expires += days * D;
  } else throw new ApiError('invalid_request');
  if (feedUnsafe(body) || (options ?? []).some(feedUnsafe)) throw new ApiError('contact_info');
  const s = loadFeed(); seed(s, env.users);
  throttle(s, env, `feed_${d.kind}`, d.kind === 'story' ? 10 : d.kind === 'poll' ? 5 : 2, D);
  const id = `feed-${crypto.randomUUID()}`;
  s.posts.push({ id, kind: d.kind, author_id: env.meId, body, options, mood: d.kind === 'story' ? d.mood! : null, status, created_at: new Date().toISOString(), expires_at: new Date(expires).toISOString(), decision_note: null });
  saveFeed(s);
  return id;
}

function viewable(s: FeedState, env: FeedEnv, id: string): Row {
  const p = s.posts.find((x) => x.id === id);
  if (!p || !visible(env, p)) throw new ApiError('unavailable');
  return p;
}

export function feedVote(env: FeedEnv, id: string, option: number): void {
  const s = loadFeed(); const p = viewable(s, env, id);
  if (p.kind !== 'poll' || p.author_id === env.meId || p.status !== 'active') throw new ApiError('unavailable');
  if (!Number.isInteger(option) || option < 0 || option >= (p.options?.length ?? 0)) throw new ApiError('invalid_request');
  if (s.votes.some((v) => v.post_id === id && v.user_id === env.meId)) throw new ApiError('already_voted');
  throttle(s, env, 'feed_act', 120, H);
  s.votes.push({ post_id: id, user_id: env.meId, option }); saveFeed(s);
}

export function feedHeart(env: FeedEnv, id: string, on: boolean): void {
  const s = loadFeed(); const p = viewable(s, env, id);
  if (p.kind === 'poll' || p.author_id === env.meId || p.status !== 'active') throw new ApiError('unavailable');
  throttle(s, env, 'feed_act', 120, H);
  s.hearts = s.hearts.filter((h) => !(h.post_id === id && h.user_id === env.meId));
  if (on) s.hearts.push({ post_id: id, user_id: env.meId });
  saveFeed(s);
}

export function feedRemove(env: FeedEnv, id: string): void {
  const s = loadFeed(); const p = s.posts.find((x) => x.id === id);
  if (p && p.author_id === env.meId && (p.status === 'pending' || p.status === 'active')) { p.status = 'removed'; saveFeed(s); }
}

export function feedReport(env: FeedEnv, id: string, reason: string): void {
  const s = loadFeed(); const p = viewable(s, env, id);
  if (p.author_id === env.meId || p.status !== 'active') throw new ApiError('unavailable');
  const r = clean(reason, true).slice(0, 300);
  if (r.length < 3) throw new ApiError('invalid_report');
  if (s.reports.some((x) => x.post_id === id && x.reporter_id === env.meId)) throw new ApiError('already_reported');
  if (s.reports.filter((x) => x.reporter_id === env.meId && Date.now() - Date.parse(x.created_at) < H).length >= 10) throw new ApiError('rate_limited');
  s.reports.push({ id: `fr-${crypto.randomUUID()}`, post_id: id, reporter_id: env.meId, reason: r, status: 'open', action: null, admin_note: null, created_at: new Date().toISOString() });
  if (s.reports.filter((x) => x.post_id === id && x.status === 'open').length >= 3 && p.status === 'active') p.status = 'hidden';
  saveFeed(s);
}

function admin(env: FeedEnv) { if (!env.isAdmin) throw new ApiError('forbidden'); }

export function adminPending(env: FeedEnv): AdminFeedPending[] {
  admin(env); const s = loadFeed();
  return s.posts.filter((p) => p.kind === 'confession' && p.status === 'pending' && p.author_id !== env.meId && env.can(p.author_id))
    .sort((a, b) => a.created_at.localeCompare(b.created_at)).map((p) => ({ id: p.id, body: p.body, created_at: p.created_at }));
}

export function adminDecide(env: FeedEnv, id: string, approve: boolean, note?: string): void {
  admin(env); const s = loadFeed(); const p = s.posts.find((x) => x.id === id);
  if (!p || !env.can(p.author_id)) throw new ApiError('not_found');
  if (p.kind !== 'confession' || p.status !== 'pending') throw new ApiError('invalid_transition');
  if (p.author_id === env.meId) throw new ApiError('forbidden');
  p.status = approve ? 'active' : 'rejected'; p.decision_note = clean(note, true).slice(0, 300) || null;
  if (approve) p.expires_at = new Date(Date.now() + 7 * D).toISOString();
  saveFeed(s);
}

export function adminReports(env: FeedEnv, status: 'open' | 'dismissed' | 'actioned' | 'all'): AdminFeedReport[] {
  admin(env); const s = loadFeed();
  return s.reports.filter((r) => (status === 'all' || r.status === status) && env.can(s.posts.find((x) => x.id === r.post_id)!.author_id, r.reporter_id)).sort((a, b) => Number(b.status === 'open') - Number(a.status === 'open') || b.created_at.localeCompare(a.created_at))
    .slice(0, 200).map((r) => {
      const p = s.posts.find((x) => x.id === r.post_id)!; const anon = p.kind === 'confession';
      return { id: r.id, reason: r.reason, created_at: r.created_at, status: r.status, action: r.action, admin_note: r.admin_note,
        reporter_name: env.users.find((u) => u.id === r.reporter_id)?.full_name ?? 'Someone', post_id: p.id, post_kind: p.kind, post_body: p.body, post_status: p.status,
        author_id: anon ? null : p.author_id, author_name: anon ? null : env.users.find((u) => u.id === p.author_id)?.full_name ?? null,
        distinct_reporters: new Set(s.reports.filter((x) => x.post_id === p.id).map((x) => x.reporter_id)).size };
    });
}

export function adminAct(env: FeedEnv, reportId: string, action: 'dismiss' | 'hide' | 'restore', note?: string): void {
  admin(env); const s = loadFeed(); const r = s.reports.find((x) => x.id === reportId);
  if (!r || !env.can(s.posts.find((x) => x.id === r.post_id)?.author_id ?? '', r.reporter_id)) throw new ApiError('not_found');
  const p = s.posts.find((x) => x.id === r.post_id); const n = clean(note, true).slice(0, 500) || null;
  if (action === 'dismiss') {
    if (r.status === 'open') { r.status = 'dismissed'; r.action = 'dismiss'; r.admin_note = n; }
    if (p && p.status === 'hidden' && !s.reports.some((x) => x.post_id === p.id && x.status === 'open') && Date.parse(p.expires_at) > Date.now()) p.status = 'active';
  } else if (action === 'hide') {
    if (p) p.status = 'hidden';
    for (const x of s.reports.filter((y) => y.post_id === r.post_id && y.status === 'open')) { x.status = 'actioned'; x.action = 'hide'; x.admin_note = n; }
  } else {
    if (p && p.status === 'hidden' && Date.parse(p.expires_at) > Date.now()) p.status = 'active';
    r.action = 'restore'; r.admin_note = n ?? r.admin_note;
  }
  saveFeed(s);
}

export function adminReveal(env: FeedEnv, postId: string, note: string): { author_id: string; author_name: string } {
  admin(env); const s = loadFeed(); const p = s.posts.find((x) => x.id === postId);
  const n = clean(note, true).slice(0, 300);
  if (n.length < 10) throw new ApiError('invalid_request');
  if (!p || !env.can(p.author_id) || p.kind !== 'confession' || !s.reports.some((r) => r.post_id === postId && r.reporter_id !== env.meId)) throw new ApiError('not_found');
  if (p.author_id === env.meId) throw new ApiError('forbidden');
  s.reveals.push({ post_id: postId, admin_id: env.meId, note: n, at: new Date().toISOString() }); saveFeed(s);
  return { author_id: p.author_id, author_name: env.users.find((u) => u.id === p.author_id)?.full_name ?? 'Unknown' };
}
