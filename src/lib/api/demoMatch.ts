/**
 * Demo-mode mirror of public.suggested_people (supabase/migrations/20261115000000_p2_vibe_match.sql).
 * Same eligibility, same score, same caps. Only the tie-break hash differs (demo uses a small string hash; SQL uses md5).
 */
import { SUGGESTION_LIMITS, type Suggestion } from '../types';

export interface MatchUser {
  id: string; full_name: string; branch: string; course: string; year: number; age: number; show_age: boolean; bio: string;
  avatar_url: string | null; interests: string[]; vibes: string[]; created_at: string;
}
export interface MatchDb {
  users: MatchUser[];
  connections: { requester_id: string; receiver_id: string; status: string }[];
  circles: { id: string; name: string; status: 'active' | 'hidden' }[];
  circleMembers: { circle_id: string; user_id: string }[];
}
export interface MatchEnv { isBlockedPair(a: string, b: string): boolean; isRestricted(id: string): boolean }

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;   // avalanche, so a new day reshuffles
  return h >>> 0;
};
const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function scoreOf(s: { shared_interests: string[]; shared_vibes: string[]; shared_circles: string[]; mutuals: number; cross_branch: boolean; sameYear: boolean }): number {
  return 3 * Math.min(s.shared_interests.length, 5) + 2 * Math.min(s.shared_vibes.length, 3) + 4 * s.shared_circles.length
    + 3 * Math.min(s.mutuals, 3) + (s.sameYear ? 1 : 0) + (s.cross_branch ? 2 : 0);
}

export function computeSuggestions(db: MatchDb, meId: string, env: MatchEnv, limit = 10, offset = 0, day = new Date().toISOString().slice(0, 10)): Suggestion[] {
  const lim = Math.min(Math.max(limit, 1), SUGGESTION_LIMITS.maxLimit);
  const off = Math.max(offset, 0);
  if (off > SUGGESTION_LIMITS.maxOffset) return [];
  const me = db.users.find((u) => u.id === meId);
  if (!me) return [];

  const touched = new Set(db.connections.filter((c) => c.requester_id === meId || c.receiver_id === meId).map((c) => pairKey(c.requester_id, c.receiver_id)));
  const accepted = new Set(db.connections.filter((c) => c.status === 'accepted').map((c) => pairKey(c.requester_id, c.receiver_id)));
  const friends = db.connections
    .filter((c) => c.status === 'accepted' && (c.requester_id === meId || c.receiver_id === meId))
    .map((c) => (c.requester_id === meId ? c.receiver_id : c.requester_id))
    .filter((f) => !env.isBlockedPair(meId, f) && !env.isRestricted(f));
  const myCircles = new Set(db.circleMembers.filter((m) => m.user_id === meId).map((m) => m.circle_id));
  const activeName = new Map(db.circles.filter((c) => c.status === 'active').map((c) => [c.id, c.name]));

  const rows: (Suggestion & { tie: number })[] = [];
  for (const p of db.users) {
    if (p.id === meId || env.isBlockedPair(meId, p.id) || env.isRestricted(p.id) || touched.has(pairKey(meId, p.id))) continue;
    const shared_interests = p.interests.filter((i) => me.interests.includes(i)).sort();
    const shared_vibes = p.vibes.filter((v) => me.vibes.includes(v)).sort();
    const shared_circles = db.circleMembers
      .filter((m) => m.user_id === p.id && myCircles.has(m.circle_id) && activeName.has(m.circle_id))
      .map((m) => activeName.get(m.circle_id) as string).sort().slice(0, 3);
    const mutuals = friends.filter((f) => accepted.has(pairKey(f, p.id))).length;
    if (shared_interests.length + shared_vibes.length + shared_circles.length + mutuals === 0) continue;
    const cross_branch = p.branch !== me.branch && shared_interests.length + shared_vibes.length > 0;
    const score = scoreOf({ shared_interests, shared_vibes, shared_circles, mutuals, cross_branch, sameYear: p.year === me.year });
    rows.push({
      id: p.id, full_name: p.full_name, branch: p.branch, course: p.course, year: p.year, age: p.show_age ? p.age : null, bio: p.bio,
      avatar_url: p.avatar_url, interests: [...p.interests], vibes: [...p.vibes], created_at: p.created_at,
      score, shared_interests, shared_vibes, shared_circles, mutuals, cross_branch, tie: hash(p.id + day),
    });
  }
  rows.sort((a, b) => b.score - a.score || a.tie - b.tie || a.id.localeCompare(b.id));
  return rows.slice(off, off + lim).map(({ tie: _tie, ...s }) => s);
}
