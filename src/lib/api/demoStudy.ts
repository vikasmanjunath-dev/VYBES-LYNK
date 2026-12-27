import { ApiError } from '../errors';
import { cleanText, feedUnsafe } from '../text';
import { freeWindows, validSlot, MAX_SLOTS } from '../timetable';
import type { FreeWindow, StudyRoom, StudyRoomDraft, StudyRoomMember, Timetable, TimetableSlot } from '../types';

/** Study rooms and timetables in demo mode (rules mirror supabase/migrations/20261206000000_study_timetable_mentor.sql). localStorage so two tabs see each other. */
interface RoomRow { id: string; host_id: string; name: string; subject: string; focus_min: 25 | 50; break_min: 5 | 10; started_at: string; ends_at: string; status: 'open' | 'closed' }
export interface StudyState {
  rooms: RoomRow[]; members: { room_id: string; user_id: string; joined_at: string }[];
  slots: Record<string, TimetableSlot[]>; share: Record<string, boolean>; log: { user_id: string; kind: string; at: number }[]; seeded: boolean;
}
export interface StudyUser { id: string; full_name: string; avatar_url: string | null; branch: string; year: number; created_at: string }
export interface StudyEnv { meId: string; users: StudyUser[]; blocked(a: string, b: string): boolean; connected(a: string, b: string): boolean }

const KEY = 'vl-demo-study';
const H = 3_600_000;
export const emptyStudy = (): StudyState => ({ rooms: [], members: [], slots: {}, share: {}, log: [], seeded: false });
export function loadStudy(): StudyState {
  try { const o = JSON.parse(localStorage.getItem(KEY) ?? '') as StudyState; if (Array.isArray(o.rooms)) return o; } catch { /* empty */ }
  return emptyStudy();
}
export function saveStudy(s: StudyState): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* quota */ } }
export function resetStudy(): void { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
const clean = (t: string | undefined) => cleanText(t ?? '').replace(/\s+/g, ' ').trim();
const uid = () => (globalThis.crypto?.randomUUID?.() ?? `r-${Date.now()}-${Math.random().toString(16).slice(2)}`);

function seed(s: StudyState, env: StudyEnv): void {
  if (s.seeded) return;
  s.seeded = true;
  const others = env.users.filter((u) => u.id !== env.meId);
  const host = others[0]; if (!host) return;
  const now = Date.now();
  const id = 'room-seed-1';
  s.rooms.push({ id, host_id: host.id, name: 'Library quiet hour', subject: 'DBMS', focus_min: 25, break_min: 5, started_at: new Date(now - 8 * 60_000).toISOString(), ends_at: new Date(now + 3 * H).toISOString(), status: 'open' });
  s.members.push({ room_id: id, user_id: host.id, joined_at: new Date(now - 8 * 60_000).toISOString() });
  if (others[1]) s.members.push({ room_id: id, user_id: others[1].id, joined_at: new Date(now - 5 * 60_000).toISOString() });
}

function throttle(s: StudyState, env: StudyEnv, kind: string, limit: number, windowMs: number): void {
  const now = Date.now();
  s.log = s.log.filter((l) => now - l.at < 2 * 86_400_000);
  if (s.log.filter((l) => l.user_id === env.meId && l.kind === kind && now - l.at < windowMs).length >= limit) throw new ApiError('rate_limited');
  s.log.push({ user_id: env.meId, kind, at: now });
}
const isOpen = (r: RoomRow) => r.status === 'open' && Date.parse(r.ends_at) > Date.now();
const user = (env: StudyEnv, id: string) => env.users.find((u) => u.id === id);
function viewable(s: StudyState, env: StudyEnv, r: RoomRow): boolean {
  return isOpen(r) && (r.host_id === env.meId || !env.blocked(env.meId, r.host_id)) && !!user(env, r.host_id) && s.rooms.includes(r);
}
function view(s: StudyState, env: StudyEnv, r: RoomRow): StudyRoom {
  const h = user(env, r.host_id)!;
  const mine = s.members.some((m) => m.room_id === r.id && m.user_id === env.meId);
  return { id: r.id, name: r.name, subject: r.subject, focus_min: r.focus_min, break_min: r.break_min, started_at: r.started_at, ends_at: r.ends_at, host_id: r.host_id,
    host_name: h.full_name, host_avatar: h.avatar_url, member_count: s.members.filter((m) => m.room_id === r.id).length, is_member: mine, is_host: r.host_id === env.meId };
}

export function roomList(env: StudyEnv): StudyRoom[] {
  const s = loadStudy(); seed(s, env); saveStudy(s);
  return s.rooms.filter((r) => viewable(s, env, r)).map((r) => view(s, env, r))
    .sort((a, b) => Number(b.is_member) - Number(a.is_member) || b.member_count - a.member_count || Date.parse(b.started_at) - Date.parse(a.started_at)).slice(0, 50);
}

export function roomCreate(env: StudyEnv, d: StudyRoomDraft): string {
  const s = loadStudy(); seed(s, env);
  const name = clean(d.name).slice(0, 60), subject = clean(d.subject).slice(0, 60);
  if (name.length < 3 || name.length > 40 || subject.length > 30 || ![25, 50].includes(d.focus_min) || ![5, 10].includes(d.break_min)) throw new ApiError('invalid_request');
  if (feedUnsafe(name) || feedUnsafe(subject)) throw new ApiError('contact_info');
  const me = user(env, env.meId);
  if (me && Date.now() - Date.parse(me.created_at) < 24 * H) throw new ApiError('too_new');
  if (s.rooms.some((r) => r.host_id === env.meId && isOpen(r))) throw new ApiError('room_limit');
  throttle(s, env, 'room_create', 6, 24 * H);
  s.members = s.members.filter((m) => m.user_id !== env.meId);
  const id = uid(), now = Date.now();
  s.rooms.push({ id, host_id: env.meId, name, subject, focus_min: d.focus_min, break_min: d.break_min, started_at: new Date(now).toISOString(), ends_at: new Date(now + 4 * H).toISOString(), status: 'open' });
  s.members.push({ room_id: id, user_id: env.meId, joined_at: new Date(now).toISOString() });
  saveStudy(s); return id;
}

export function roomJoin(env: StudyEnv, id: string): void {
  const s = loadStudy(); const r = s.rooms.find((x) => x.id === id);
  if (!r || !viewable(s, env, r)) throw new ApiError('unavailable');
  if (s.members.some((m) => m.room_id === id && m.user_id === env.meId)) return;
  if (s.members.filter((m) => m.room_id === id).length >= 12) throw new ApiError('room_full');
  throttle(s, env, 'room_join', 30, H);
  saveStudy(s);
  // one room at a time; leaving properly hands over (or closes) a room I host
  for (const m of s.members.filter((x) => x.user_id === env.meId)) roomLeave(env, m.room_id);
  const after = loadStudy();
  after.members.push({ room_id: id, user_id: env.meId, joined_at: new Date().toISOString() });
  saveStudy(after);
}

export function roomLeave(env: StudyEnv, id: string): void {
  const s = loadStudy();
  s.members = s.members.filter((m) => !(m.room_id === id && m.user_id === env.meId));
  const r = s.rooms.find((x) => x.id === id);
  if (r && r.host_id === env.meId && r.status === 'open') {
    const next = s.members.filter((m) => m.room_id === id).sort((a, b) => a.joined_at.localeCompare(b.joined_at))[0];
    if (next) r.host_id = next.user_id; else r.status = 'closed';
  }
  saveStudy(s);
}

export function roomClose(env: StudyEnv, id: string): void {
  const s = loadStudy(); const r = s.rooms.find((x) => x.id === id);
  if (r && r.host_id === env.meId && r.status === 'open') { r.status = 'closed'; s.members = s.members.filter((m) => m.room_id !== id); saveStudy(s); }
}

export function roomMembers(env: StudyEnv, id: string): StudyRoomMember[] {
  const s = loadStudy(); const r = s.rooms.find((x) => x.id === id);
  if (!r || !viewable(s, env, r) || !s.members.some((m) => m.room_id === id && m.user_id === env.meId)) throw new ApiError('unavailable');
  return s.members.filter((m) => m.room_id === id).sort((a, b) => Number(b.user_id === r.host_id) - Number(a.user_id === r.host_id) || a.joined_at.localeCompare(b.joined_at))
    .filter((m) => m.user_id === env.meId || !env.blocked(env.meId, m.user_id))
    .flatMap((m) => { const u = user(env, m.user_id); return u ? [{ user_id: u.id, full_name: u.full_name, avatar_url: u.avatar_url, branch: u.branch, year: u.year, is_host: u.id === r.host_id, is_me: u.id === env.meId }] : []; });
}

export function ttGet(env: StudyEnv): Timetable { const s = loadStudy(); return { share: !!s.share[env.meId], slots: s.slots[env.meId] ?? [] }; }
export function ttSave(env: StudyEnv, slots: TimetableSlot[]): void {
  if (!Array.isArray(slots) || slots.length > MAX_SLOTS || !slots.every(validSlot)) throw new ApiError('invalid_request');
  const s = loadStudy(); throttle(s, env, 'timetable_save', 30, 24 * H);
  s.slots[env.meId] = slots.map((x) => ({ day: x.day, start: x.start, end: x.end })); saveStudy(s);
}
export function ttShare(env: StudyEnv, on: boolean): void { const s = loadStudy(); s.share[env.meId] = !!on; saveStudy(s); }
export function ttOverlap(env: StudyEnv, other: string): FreeWindow[] {
  const s = loadStudy();
  if (!other || other === env.meId || env.blocked(env.meId, other) || !env.connected(env.meId, other) || !s.share[other] || !s.slots[env.meId]?.length || !s.slots[other]?.length) throw new ApiError('unavailable');
  return freeWindows(s.slots[env.meId]!, s.slots[other]!);
}
