/**
 * Demo backend: a complete in-browser implementation of the Api interface, backed by localStorage.
 * Used when no Supabase keys are configured (or VITE_DEMO_MODE=true) and by the end-to-end test.
 * Data is shared between tabs of the same browser; the login session is per tab, so you can sign in as two
 * different people in two tabs and watch requests arrive in real time.
 *
 * It applies the same rules as the SQL (state machine, blocks, bounds, rounding, ghost, active window).
 */
import { cleanName, cleanText } from '../text';
import demoStudents from '../../demo/students.json';
import { DEMO_LOGIN_EMAIL, DEMO_PASSWORD } from './demoLogin';
import { VIBES } from '../../config/options';
import { ACTIVE_WINDOW_MS, CAMPUS, DECLINE_COOLDOWN_MS } from '../../config/campus';
import { ApiError } from '../errors';
import { computeSuggestions } from './demoMatch';
import { mutualConnections, reportOutcomes } from './demoTrust';
import * as feedLib from './demoFeed';
import * as studyLib from './demoStudy';
import * as monitorLib from './demoMonitor';
import { createBoardsApi, emptyBoardStore, pruneBoards, purgeUserFromBoards, seedBoards, type BoardStore } from './demoBoards';
import { createEventsApi, emptyEventStore, pruneEvents, purgeUserFromEvents, seedEvents, type EventStore } from './demoEvents';
import { createTeamupsApi, emptyTeamupStore, pruneTeamups, purgeUserFromTeamups, seedTeamups, type TeamupStore } from './demoTeamups';
import { createCirclesApi, emptyCircleStore, purgeUserFromCircles, seedCircles, type CircleStore } from './demoCircles';
import { filterPeople, sanitizeFilters } from '../filters';
import { insideBounds, isImplausibleJump, PLAUSIBILITY, roundCoord } from '../geo';
import { fileToDataUrl } from '../image';
import {
  checkCancel, checkRespond, checkSend, checkUnconnect, findPair, isPair,
} from '../requestMachine';
import type { GroupScope,
  AccountStatus, AdminAction, AdminReport, BlockedUser, ChatMessage, Connection, MapPin, MapVisibility, MyPresence, PeopleFilters, PinsResult, PrivatePatch, PrivateSettings,
  Profile, ProfilePatch, ReportCategory, SharedContacts, SignUpInput,
  VerificationLevel, VerificationMethod, AdminVerificationRequest,
} from '../types';
import { FEEDBACK_MAX, FEEDBACK_MIN, SAVED_FILTER_MAX, SUGGESTION_LIMITS, type FeedbackKind, type MentorMatch, type SavedFilter, type VibeResult } from '../types';
import { normalizeUsn, validateEmail, validateUsn } from '../validation';
import type { Api, AuthEvent } from './types';

const DB_KEY = 'vl-demo-db-v2';
const SESSION_KEY = 'vl-demo-session';
interface DemoVerifRow { id: string; user_id: string; full_name: string; branch: string; year: number; method: VerificationMethod; note: string; status: 'pending' | 'approved' | 'rejected' | 'cancelled'; created_at: string; decided_at: string | null; decision_note: string | null; decided_by: string | null; photo: string | null }
// persisted (localStorage) so a student's request is visible to a moderator signed in on another tab
const VKEY = 'vl-demo-verif';
interface DemoVerifState { rows: DemoVerifRow[]; verified: string[]; views: { request: string; admin: string }[] }
function vload(): DemoVerifState {
  try { const o = JSON.parse(localStorage.getItem(VKEY) ?? '') as DemoVerifState; if (Array.isArray(o.rows)) return o; } catch { /* empty */ }
  return { rows: [], verified: [], views: [] };
}
function vsave(v: DemoVerifState) { try { localStorage.setItem(VKEY, JSON.stringify(v)); } catch { /* quota */ } }
function readAsDataUrl(b: Blob): Promise<string> { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(b); }); }
// Group messages and read marks are kept in localStorage so two tabs share them and unread counts work; mutes and push tokens are in memory.
interface DemoGroupMsg { image_path?: string | null; id: string; scope: string; scope_id: string; sender_id: string; body: string; created_at: string; deleted: boolean }
const demoGroup: DemoGroupMsg[] = [];
const GKEY = 'vl-demo-group';
const demoRead: Record<string, string> = {};   // `${user}:${scope}:${id}` -> when last read
const demoQuiet: Record<string, boolean> = {};   // same key; present = notifications off
function syncGroup() {
  try {
    const v = JSON.parse(localStorage.getItem(GKEY) ?? 'null') as { rows: DemoGroupMsg[]; read: Record<string, string>; quiet?: Record<string, boolean> } | null;
    demoGroup.splice(0, demoGroup.length, ...(v?.rows ?? []));
    for (const k of Object.keys(demoRead)) delete demoRead[k];
    Object.assign(demoRead, v?.read ?? {});
    for (const k of Object.keys(demoQuiet)) delete demoQuiet[k];
    Object.assign(demoQuiet, v?.quiet ?? {});
  } catch { /* keep what is in memory */ }
}
function saveGroup() { try { localStorage.setItem(GKEY, JSON.stringify({ rows: demoGroup, read: demoRead, quiet: demoQuiet })); } catch { /* full or blocked */ } }
const demoSaved = new Map<string, SavedFilter[]>();
const demoVibe = new Map<string, VibeResult>();
const demoVotes = new Map<string, Set<string>>();   // note id -> voter ids
const demoBoardPhotos = new Map<string, string>();   // post id -> fake storage path
const demoMuted = new Set<string>();   // `${muter}:${muted}`, like the mutes table
const demoPhotos = new Map<string, string>();   // fake storage path -> object URL (lives until reload)
let demoPhotoSeq = 0;
function demoStorePhoto(photo: Blob): string { const p = `demo/${++demoPhotoSeq}-${Date.now()}.jpg`; demoPhotos.set(p, URL.createObjectURL(photo)); return p; }
function demoDropPhoto(path: string | undefined) { const u = path ? demoPhotos.get(path) : undefined; if (u) { URL.revokeObjectURL(u); demoPhotos.delete(path!); } }
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
export { DEMO_LOGIN_EMAIL, DEMO_PASSWORD };
export const DEMO_ADMIN_EMAIL = 'admin@college.edu';
const ADMIN_ID = '00000000-0000-4000-8000-000000009999';

interface DemoUser {
  id: string; email: string; password: string; usn: string;
  full_name: string; branch: string; course: string; year: number; age: number; bio: string;
  avatar_url: string | null; interests: string[]; vibes: string[]; created_at: string;
  phone: string | null; share_email: boolean; share_phone: boolean; share_usn: boolean;
  location_consent_at: string | null; is_demo: boolean;
  show_age: boolean; visibility: MapVisibility;
  campus?: string;   // unset = the one demo campus
}
interface DemoAppeal { id: string; user_id: string; message: string; status: 'pending' | 'upheld' | 'reversed'; created_at: string; decided_at?: string; decision_note: string | null }
interface DemoSanction { status: 'warned' | 'suspended' | 'banned'; until: string | null; note: string | null }
interface DemoPresence { is_live: boolean; ghost: boolean; lat: number | null; lng: number | null; last_seen: number; unverified_until?: number | null; live_until?: number | null }
interface DemoDb extends CircleStore, TeamupStore, EventStore, BoardStore {
  users: DemoUser[];
  presence: Record<string, DemoPresence>;
  connections: Connection[];
  blocks: { blocker_id: string; blocked_id: string; created_at: string }[];
  reports: {
    id: string; reporter_id: string; reported_id: string; reason: string; category?: ReportCategory; created_at: string;
    status: 'open' | 'dismissed' | 'actioned'; action: string | null; admin_note: string | null;
  }[];
  messages: ChatMessage[];
  sanctions: Record<string, DemoSanction>;
  reportPhotos?: { report_id: string; path: string; note: string | null; held_at?: string }[];
  appeals?: DemoAppeal[];   // optional: saved demo data from before appeals has none
  admins: string[];
  /** Campus moderators only (admins.campus_id in SQL); an admin without an entry is a super admin. */
  adminCampus?: Record<string, string>;
  requestLog: { user_id: string; at: number }[];
  searchLog?: { user_id: string; at: number; units: number }[];
  /** Added later; older saved demo data lacks it. */
  feedback?: { id: string; user_id: string; kind: FeedbackKind; body: string; page: string | null; status: 'new' | 'done'; created_at: string }[];
}

const uuid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

function seedDb(): DemoDb {
  const now = Date.now();
  const users: DemoUser[] = [];
  const presence: DemoDb['presence'] = {};
  for (const s of demoStudents as unknown as Array<Record<string, unknown>>) {
    const id = `00000000-0000-4000-8000-${String(s.n).padStart(12, '0')}`;
    users.push({
      id, email: String(s.email), password: DEMO_PASSWORD, usn: String(s.usn),
      full_name: String(s.full_name), branch: String(s.branch), course: String(s.course),
      year: Number(s.year), age: Number(s.age), bio: String(s.bio), avatar_url: null,
      interests: s.interests as string[], vibes: s.vibes as string[],
      created_at: new Date(now - 86400000 * 30).toISOString(),
      phone: null, share_email: true, share_phone: false, share_usn: false,
      location_consent_at: new Date(now).toISOString(), is_demo: true, show_age: true, visibility: 'everyone',
    });
    presence[id] = {
      is_live: Boolean(s.live), ghost: false,
      lat: s.live ? Number(s.lat) : null, lng: s.live ? Number(s.lng) : null, last_seen: now,
    };
  }
  users.push({
    id: ADMIN_ID, email: DEMO_ADMIN_EMAIL, password: DEMO_PASSWORD, usn: '1DT20AD001',
    full_name: 'Campus Admin', branch: 'CSE', course: 'B.E.', year: 4, age: 22, bio: 'Moderator account (demo).',
    avatar_url: null, interests: [], vibes: [], created_at: new Date(now - 86400000 * 30).toISOString(),
    phone: null, share_email: false, share_phone: false, share_usn: false,
    location_consent_at: null, is_demo: false, show_age: true, visibility: 'everyone',
  });
  presence[ADMIN_ID] = { is_live: false, ghost: false, lat: null, lng: null, last_seen: now };
  return {
    users, presence, connections: [], blocks: [], reports: [], requestLog: [], ...seedCircles(users.map((u) => u.id), now), ...seedTeamups(users.map((u) => u.id), now), ...seedEvents(users.map((u) => u.id), now), ...seedBoards(users.map((u) => u.id), now),
    messages: [], sanctions: {}, admins: [ADMIN_ID],
  };
}

/** Mirrors private.admin_can_user: every target must be on a campus moderator's campus. A missing target is super admin only. */
function adminCan(db: DemoDb, admin: string, ...targets: (string | null | undefined)[]): boolean {
  if (!db.admins.includes(admin)) return false;
  const scope = db.adminCampus?.[admin];
  const campusOf = (id: string) => db.users.find((u) => u.id === id)?.campus ?? 'main';
  return !scope || targets.every((t) => !!t && campusOf(t) === scope);
}

let cache: DemoDb | null = null;
const listeners = new Set<() => void>();
const authListeners = new Set<(id: string | null, ev: AuthEvent) => void>();

function load(): DemoDb {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) { cache = { ...emptyCircleStore(), ...emptyTeamupStore(), ...emptyEventStore(), ...emptyBoardStore(), ...(JSON.parse(raw) as DemoDb) }; pruneTeamups(cache); pruneEvents(cache); pruneBoards(cache); return cache; }
  } catch { /* fall through to reseed */ }
  cache = seedDb();
  persist();
  return cache;
}
function persist() {
  try { localStorage.setItem(DB_KEY, JSON.stringify(cache)); } catch { /* quota: keep in memory */ }
}
function save() { persist(); listeners.forEach((l) => l()); }

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === DB_KEY) { cache = null; listeners.forEach((l) => l()); }
  });
}

const delay = () => new Promise<void>((r) => setTimeout(r, 40));
const sessionId = (): string | null => {
  try { return sessionStorage.getItem(SESSION_KEY); } catch { return null; }
};
function me(db: DemoDb): DemoUser {
  const id = sessionId();
  const u = id ? db.users.find((x) => x.id === id) : undefined;
  if (!u) throw new ApiError('not_authenticated');
  return u;
}
const isBlockedPair = (db: DemoDb, a: string, b: string) =>
  db.blocks.some((x) => (x.blocker_id === a && x.blocked_id === b) || (x.blocker_id === b && x.blocked_id === a));

/** One open report per reporter and person; a later photo joins it (mirrors report_message and group_report). */
function fileReport(db: DemoDb, reporter: string, reported: string, photo: string | null | undefined, category: string, reason: string, photoNote: string) {
  const hold = (report_id: string, note: string | null) => { if (photo) (db.reportPhotos ??= []).push({ report_id, path: photo, note, held_at: new Date().toISOString() }); };
  const open = db.reports.find((r) => r.reporter_id === reporter && r.reported_id === reported && r.status === 'open');
  if (open) {
    if (!photo) throw new ApiError('already_reported');
    const mine = (db.reportPhotos ?? []).filter((p) => p.report_id === open.id);
    if (mine.some((p) => p.path === photo)) throw new ApiError('already_reported');
    if (mine.length >= 10) throw new ApiError('rate_limited');
    const rank = ['other', 'spam', 'inappropriate', 'impersonation', 'harassment', 'stalking'];
    if (rank.indexOf(category) > rank.indexOf(open.category ?? 'other')) open.category = category as NonNullable<typeof open.category>;
    hold(open.id, photoNote.slice(0, 500));
  } else {
    if (db.reports.filter((r) => r.reporter_id === reporter && Date.now() - new Date(r.created_at).getTime() < 3600000).length >= 10) throw new ApiError('rate_limited');
    const id = uuid();
    db.reports.push({ id, reporter_id: reporter, reported_id: reported, reason: reason.slice(0, 500), category: category as DemoDb['reports'][number]['category'], created_at: new Date().toISOString(), status: 'open', action: null, admin_note: null });
    hold(id, null);
  }
  save();
}

function isRestricted(db: DemoDb, id: string): boolean {
  const s = db.sanctions[id];
  if (!s) return false;
  return s.status === 'banned' || (s.status === 'suspended' && (!s.until || new Date(s.until).getTime() > Date.now()));
}
function assertActive(db: DemoDb, id: string) {
  if (isRestricted(db, id)) throw new ApiError('account_restricted');
}
/** Same as private.group_member: circle members; event host and people going; team-up author and accepted people. */
function isGroupMember(db: DemoDb, scope: string, id: string, userId: string): boolean {
  if (scope === 'circle') return db.circles.some((c) => c.id === id && c.status === 'active') && db.circleMembers.some((x) => x.circle_id === id && x.user_id === userId);
  if (scope === 'event') return db.events.some((e) => e.id === id && e.status !== 'hidden' && (e.host_id === userId || db.eventRsvps.some((r) => r.event_id === id && r.user_id === userId && r.status === 'going')));
  if (scope === 'teamup') return db.teamups.some((t) => t.id === id && t.status !== 'hidden' && (t.author_id === userId || db.teamupResponses.some((r) => r.teamup_id === id && r.user_id === userId && r.status === 'accepted')));
  return false;
}
/** private.group_manager: circle owner/mod, event host, team-up author, or an admin whose campus covers them. */
function isGroupManager(db: DemoDb, scope: string, id: string, userId: string): boolean {
  const owner = scope === 'circle' ? db.circleMembers.find((x) => x.circle_id === id && x.role === 'owner')?.user_id
    : scope === 'event' ? db.events.find((e) => e.id === id)?.host_id
    : db.teamups.find((t) => t.id === id)?.author_id;
  if (adminCan(db, userId, owner)) return true;
  return scope === 'circle' ? db.circleMembers.some((x) => x.circle_id === id && x.user_id === userId && (x.role === 'owner' || x.role === 'mod')) : owner === userId;
}
function assertGroupMember(db: DemoDb, scope: string, id: string, userId: string) {
  if (!isGroupMember(db, scope, id, userId)) throw new ApiError('forbidden');
}
function assertNotTooNew(u: DemoUser) {
  if (Date.parse(u.created_at) > Date.now() - DAY_MS) throw new ApiError('too_new');
}
/** Same as private.check_photo: accounts at least a day old, 10 chat photos an hour across direct and group chats. */
function assertCanSendPhoto(db: DemoDb, u: DemoUser) {
  assertNotTooNew(u);
  syncGroup();
  const recent = (x: { sender_id: string; image_path?: string | null; created_at: string }) =>
    x.sender_id === u.id && !!x.image_path && Date.parse(x.created_at) > Date.now() - HOUR_MS;
  if (db.messages.filter(recent).length + demoGroup.filter(recent).length >= 10) throw new ApiError('rate_limited');
}
/** Counts one use of `kind` and refuses past `limit` in the window (same as private.circle_throttle). */
function spendBudget(db: DemoDb, userId: string, kind: string, limit: number, windowMs: number) {
  if (db.circleLog.filter((l) => l.user_id === userId && l.kind === kind && l.at > Date.now() - windowMs).length >= limit) throw new ApiError('rate_limited');
  db.circleLog.push({ user_id: userId, kind, at: Date.now() });
}
/** search_people's limits, one server call per 60 rows: 150 calls and 1500 rows served an hour, nothing past offset 300. */
function spendSearch<T>(db: DemoDb, userId: string, rows: T[], offset: number, limit: number): T[] {
  const out: T[] = [];
  for (let read = 0; read < limit && offset + read <= 300;) {
    const want = Math.min(60, limit - read);
    const recent = (db.searchLog ?? []).filter((l) => l.at > Date.now() - HOUR_MS);
    const mine = recent.filter((l) => l.user_id === userId);
    if (mine.length >= 150 || mine.reduce((n, l) => n + l.units, 0) + want > 1500) throw new ApiError('rate_limited');
    const got = rows.slice(offset + read, offset + read + want);
    db.searchLog = [...recent, { user_id: userId, at: Date.now(), units: got.length }];
    out.push(...got);
    read += got.length;
    if (got.length < want) break;
  }
  return out;
}
/** Moderator queues: what is waiting comes first, oldest first; history is newest decision first. */
function queueOrder(a: { status: string; created_at: string; decided_at?: string | null }, b: { status: string; created_at: string; decided_at?: string | null }): number {
  const wait = Number(b.status === 'pending') - Number(a.status === 'pending');
  if (wait) return wait;
  return (a.status === 'pending' ? 0 : (b.decided_at ?? '').localeCompare(a.decided_at ?? '')) || a.created_at.localeCompare(b.created_at);
}
function pushGroupMessage(senderId: string, scope: string, id: string, body: string, imagePath?: string) {
  demoGroup.push({ id: `gm-${demoGroup.length + 1}-${Date.now()}`, scope, scope_id: id, sender_id: senderId, body, image_path: imagePath, created_at: new Date().toISOString(), deleted: false });
  saveGroup();
}
function canSeeOnMap(db: DemoDb, viewer: string, owner: DemoUser): boolean {
  if (viewer === owner.id || owner.visibility === 'everyone') return true;
  const c = findPair(db.connections, viewer, owner.id);
  return c?.status === 'accepted';
}
/** Same rules as the database: blocked / restricted / visibility, exact position for me and my connections, a ~100 m grid cell for everyone else. */
function visiblePins(db: DemoDb, viewer: string): MapPin[] {
  const now = Date.now();
  const out: MapPin[] = [];
  for (const u of db.users) {
    const p = db.presence[u.id];
    if (!p || !p.is_live || p.ghost || p.lat == null || p.lng == null) continue;
    if (now - p.last_seen >= ACTIVE_WINDOW_MS) continue;
    const exact = u.id === viewer || findPair(db.connections, viewer, u.id)?.status === 'accepted';
    if (u.id !== viewer && (isBlockedPair(db, viewer, u.id) || isRestricted(db, u.id) || !canSeeOnMap(db, viewer, u))) continue;
    if (!exact && (p.unverified_until ?? 0) > now) continue;   // Sa-05: an unverified position is shown to connections only
    out.push({
      id: u.id, full_name: u.full_name, branch: u.branch, year: u.year, avatar_url: u.avatar_url, vibes: u.vibes,
      lat: exact ? p.lat : Math.round(p.lat * 1000) / 1000, lng: exact ? p.lng : Math.round(p.lng * 1000) / 1000,
    });
  }
  return out;
}
/** Removes the connection between two people together with its chat history (like ON DELETE CASCADE). */
function dropPair(db: DemoDb, a: string, b: string) {
  const gone = new Set(db.connections.filter((c) => isPair(c, a, b)).map((c) => c.id));
  db.connections = db.connections.filter((c) => !gone.has(c.id));
  db.messages = db.messages.filter((m) => !gone.has(m.connection_id));
}
function acceptedConn(db: DemoDb, a: string, b: string): Connection | null {
  const c = findPair(db.connections, a, b);
  return c && c.status === 'accepted' ? c : null;
}

function toProfile(u: DemoUser): Profile {
  return {
    id: u.id, full_name: u.full_name, branch: u.branch, course: u.course, year: u.year,
    age: u.show_age ? u.age : null, bio: u.bio,
    avatar_url: u.avatar_url, interests: [...u.interests], vibes: [...u.vibes], created_at: u.created_at,
  };
}
const toPrivate = (u: DemoUser): PrivateSettings => ({
  usn: u.usn, age: u.age, show_age: u.show_age, visibility: u.visibility, phone: u.phone, share_email: u.share_email, share_phone: u.share_phone, share_usn: u.share_usn,
  location_consent_at: u.location_consent_at,
});

// Keep the fake students "active": refresh heartbeat and nudge positions (like the SQL demo tick).
let ticker: ReturnType<typeof setInterval> | null = null;
function ensureTicker() {
  if (ticker || typeof window === 'undefined') return;
  const b = CAMPUS.bounds;
  const step = () => {
    const db = load();
    const now = Date.now();
    for (const u of db.users) {
      const p = db.presence[u.id];
      if (!u.is_demo || !p || !p.is_live || p.lat == null || p.lng == null) continue;
      p.last_seen = now;
      p.lat = roundCoord(Math.min(Math.max(p.lat + (Math.random() - 0.5) * 0.0002, b.south), b.north));
      p.lng = roundCoord(Math.min(Math.max(p.lng + (Math.random() - 0.5) * 0.0002, b.west), b.east));
    }
    save();
  };
  step();
  ticker = setInterval(step, 20000);
}

/** Demo-only stand-in for the manual SQL grants: put a student on another campus, or limit a moderator to one. */
export function demoSetCampus(userId: string, campus: string) {
  const u = load().users.find((x) => x.id === userId);
  if (u) { u.campus = campus; save(); }
}
export function demoSetModerator(userId: string, campus: string) {
  const db = load();
  if (!db.admins.includes(userId)) db.admins.push(userId);
  (db.adminCampus ??= {})[userId] = campus;
  save();
}

export function resetDemoData() {
  cache = seedDb();
  demoSaved.clear();
  demoVibe.clear();
  demoVotes.clear();
  demoBoardPhotos.clear();
  try { localStorage.removeItem(VKEY); } catch { /* ignore */ }
  try { localStorage.removeItem(GKEY); } catch { /* ignore */ }
  demoGroup.length = 0;
  for (const k of Object.keys(demoRead)) delete demoRead[k];
  for (const k of Object.keys(demoQuiet)) delete demoQuiet[k];
  feedLib.resetFeed();
  studyLib.resetStudy();
  monitorLib.resetMonitor();
  persist();
  listeners.forEach((l) => l());
}

function median(xs: number[]): number { const s = [...xs].sort((a, b) => a - b); const n = s.length; return n % 2 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2; }

function feedEnv(): feedLib.FeedEnv {
  const db = load(); const m = me(db);
  return { meId: m.id, isAdmin: db.admins.includes(m.id), can: (...ids) => adminCan(db, m.id, ...ids),
    users: db.users.map((u) => ({ id: u.id, full_name: u.full_name, avatar_url: u.avatar_url, branch: u.branch, year: u.year, created_at: u.created_at })),
    blocked: (a, b) => db.blocks.some((x) => (x.blocker_id === a && x.blocked_id === b) || (x.blocker_id === b && x.blocked_id === a)) };
}

function studyEnv(): studyLib.StudyEnv {
  const db = load(); const m = me(db);
  return { meId: m.id, users: db.users.map((u) => ({ id: u.id, full_name: u.full_name, avatar_url: u.avatar_url, branch: u.branch, year: u.year, created_at: u.created_at })),
    blocked: (a, b) => isBlockedPair(db, a, b),
    connected: (a, b) => db.connections.some((c) => c.status === 'accepted' && ((c.requester_id === a && c.receiver_id === b) || (c.requester_id === b && c.receiver_id === a))) };
}

export function createDemoApi(): Api {
  async function demoVerifSubmit(method: VerificationMethod, note: string, photo: string | null) {
    await delay();
    const db = load(); const m = me(db);
    const V = vload();
    if (V.verified.includes(m.id)) throw new ApiError('already_verified');
    if (V.rows.some((r) => r.user_id === m.id && r.status === 'pending')) throw new ApiError('already_pending');
    if (V.rows.filter((r) => r.user_id === m.id && Date.now() - Date.parse(r.created_at) < 7 * 86_400_000).length >= 3) throw new ApiError('rate_limited');
    V.rows.push({ id: uuid(), user_id: m.id, full_name: m.full_name, branch: m.branch, year: m.year, method, note: note.trim().slice(0, 200), status: 'pending',
      created_at: new Date().toISOString(), decided_at: null, decision_note: null, decided_by: null, photo });
    vsave(V);
  }
  const circlesApi = createCirclesApi<DemoDb>({
    load, save, delay, uuid, meId: (db) => me(db).id,
    userName: (db, id) => db.users.find((u) => u.id === id)?.full_name ?? null,
    profile: (db, id) => { const u = db.users.find((x) => x.id === id); return u ? { full_name: u.full_name, avatar_url: u.avatar_url, branch: u.branch, year: u.year } : null; },
    isBlockedPair, isRestricted, isAdmin: (db, id) => db.admins.includes(id), adminCan,
  });
  const teamupsApi = createTeamupsApi<DemoDb>({
    load, save, delay, uuid, meId: (db) => me(db).id,
    userName: (db, id) => db.users.find((u) => u.id === id)?.full_name ?? null,
    profile: (db, id) => { const u = db.users.find((x) => x.id === id); return u ? { full_name: u.full_name, avatar_url: u.avatar_url, branch: u.branch, year: u.year } : null; },
    isBlockedPair, isRestricted, isAdmin: (db, id) => db.admins.includes(id), adminCan,
  });
  const eventsApi = createEventsApi<DemoDb>({
    load, save, delay, uuid, meId: (db) => me(db).id,
    userName: (db, id) => db.users.find((u) => u.id === id)?.full_name ?? null,
    profile: (db, id) => { const u = db.users.find((x) => x.id === id); return u ? { full_name: u.full_name, avatar_url: u.avatar_url, branch: u.branch, year: u.year } : null; },
    isBlockedPair, isRestricted, isAdmin: (db, id) => db.admins.includes(id), adminCan,
    friends: (db, id) => new Set(db.connections.filter((c) => c.status === 'accepted' && (c.requester_id === id || c.receiver_id === id)).map((c) => (c.requester_id === id ? c.receiver_id : c.requester_id))),
  });
  const boardsApi = createBoardsApi<DemoDb>({
    load, save, delay, uuid, meId: (db) => me(db).id,
    userName: (db, id) => db.users.find((u) => u.id === id)?.full_name ?? null,
    profile: (db, id) => { const u = db.users.find((x) => x.id === id); return u ? { full_name: u.full_name, avatar_url: u.avatar_url, branch: u.branch, year: u.year } : null; },
    isBlockedPair, isRestricted, isAdmin: (db, id) => db.admins.includes(id), adminCan,
    messagePartner: (db, id, messageId) => {
      const m = db.messages.find((x) => x.id === messageId);
      const c = m && db.connections.find((x) => x.id === m.connection_id && x.status === 'accepted' && (x.requester_id === id || x.receiver_id === id));
      return c ? (c.requester_id === id ? c.receiver_id : c.requester_id) : null;
    },
    canPostOpenings: (db, id) => db.admins.includes(id) || !!db.users.find((u) => u.id === id)?.is_demo || vload().verified.includes(id),
    conversation: (db, id, other) => {
      const c = acceptedConn(db, id, other);
      return c ? new Set(db.messages.filter((x) => x.connection_id === c.id).map((x) => x.id)) : null;
    },
  });
  const api: Api = {
    mode: 'demo',

    auth: {
      async getUserId() { return sessionId(); },
      onChange(cb) {
        authListeners.add(cb);
        return () => { authListeners.delete(cb); };
      },
      async signUp(i: SignUpInput) {
        await delay();
        const db = load();
        const email = i.email.trim().toLowerCase();
        if (validateEmail(email)) throw new ApiError('email_domain_not_allowed');
        const usn = i.noUsn ? '' : normalizeUsn(i.usn);   // first-years may add it later
        if (i.noUsn ? i.year !== 1 : validateUsn(usn)) throw new ApiError('invalid_usn');
        if (db.users.some((u) => u.email === email)) throw new ApiError('email_taken');
        if (usn && db.users.some((u) => u.usn === usn)) throw new ApiError('usn_taken');
        if (i.password.length < 8) throw new ApiError('weak_password');
        if (!i.acceptedTerms) throw new ApiError('terms_required');
        const id = uuid();
        db.users.push({
          id, email, password: i.password, usn, full_name: cleanName(i.fullName),
          branch: i.branch, course: i.course, year: i.year, age: i.age, bio: '', avatar_url: null,
          interests: [], vibes: [], created_at: new Date().toISOString(),
          phone: null, share_email: false, share_phone: false, share_usn: false,
          location_consent_at: null, is_demo: false, show_age: true, visibility: 'connections',
        });
        db.presence[id] = { is_live: false, ghost: false, lat: null, lng: null, last_seen: Date.now() };
        save();
        sessionStorage.setItem(SESSION_KEY, id);
        authListeners.forEach((l) => l(id, 'SIGNED_IN'));
        return { needsEmailConfirmation: false };
      },
      async signInWithGoogle() { throw new ApiError('unavailable', 'Google sign-in is not available in demo mode.'); },
      async handleAuthUrl() { return false; },
      async needsOnboarding() { return false; },
      async completeProfile() { throw new ApiError('unavailable', 'Not available in demo mode.'); },
      async signIn(email, password) {
        await delay();
        const u = load().users.find((x) => x.email === email.trim().toLowerCase());
        if (!u || u.password !== password) throw new ApiError('invalid_credentials');
        sessionStorage.setItem(SESSION_KEY, u.id);
        authListeners.forEach((l) => l(u.id, 'SIGNED_IN'));
      },
      async signOut() {
        const db = load();
        const id = sessionId();
        if (id && db.presence[id]) { Object.assign(db.presence[id], { is_live: false, lat: null, lng: null }); save(); }
        sessionStorage.removeItem(SESSION_KEY);
        authListeners.forEach((l) => l(null, 'SIGNED_OUT'));
      },
      async requestPasswordReset() { await delay(); /* demo: pretend the email was sent */ },
      async updatePassword(password) {
        await delay();
        if (password.length < 8) throw new ApiError('weak_password');
        const db = load();
        me(db).password = password;
        save();
      },
      async exportMyData() {
        await delay();
        const db = load();
        const u = me(db);
        spendBudget(db, u.id, 'export', 5, HOUR_MS);
        save();
        const conns = db.connections.filter((c) => c.requester_id === u.id || c.receiver_id === u.id);
        const ids = new Set(conns.map((c) => c.id));
        const { password: _pw, ...profile } = u;
        return {
          exported_at: new Date().toISOString(), profile, presence: db.presence[u.id] ?? null, connections: conns,
          blocks: db.blocks.filter((b) => b.blocker_id === u.id), messages: db.messages.filter((m) => ids.has(m.connection_id)),
          reports_filed: db.reports.filter((r) => r.reporter_id === u.id),
          appeals: (db.appeals ?? []).filter((a) => a.user_id === u.id).map((a) => ({ message: a.message, status: a.status, created_at: a.created_at, decided_at: a.decided_at ?? null, decision_note: a.decision_note })),
        };
      },
      async deleteAccount() {
        await delay();
        const db = load();
        const id = me(db).id;
        db.users = db.users.filter((u) => u.id !== id);
        delete db.presence[id];
        const myConns = new Set(db.connections.filter((c) => c.requester_id === id || c.receiver_id === id).map((c) => c.id));   // before they go: messages hang off them
        db.connections = db.connections.filter((c) => c.requester_id !== id && c.receiver_id !== id);
        db.blocks = db.blocks.filter((b) => b.blocker_id !== id && b.blocked_id !== id);
        db.reports = db.reports.filter((r) => r.reporter_id !== id && r.reported_id !== id);
        db.requestLog = db.requestLog.filter((r) => r.user_id !== id);
        db.searchLog = db.searchLog?.filter((l) => l.user_id !== id);
        db.messages = db.messages.filter((m) => !myConns.has(m.connection_id));
        db.feedback = db.feedback?.filter((f) => f.user_id !== id);
        syncGroup();
        demoGroup.splice(0, demoGroup.length, ...demoGroup.filter((m) => m.sender_id !== id));
        for (const map of [demoRead, demoQuiet] as Record<string, unknown>[]) for (const k of Object.keys(map)) if (k.startsWith(`${id}:`)) delete map[k];
        saveGroup();
        for (const k of [...demoMuted]) if (k.split(':').includes(id)) demoMuted.delete(k);
        demoSaved.delete(id);
        demoVibe.delete(id);
        for (const voters of demoVotes.values()) voters.delete(id);
        const verif = vload();
        vsave({ rows: verif.rows.filter((r) => r.user_id !== id), verified: verif.verified.filter((v) => v !== id), views: verif.views.filter((v) => v.admin !== id) });
        purgeUserFromCircles(db, id);
        purgeUserFromTeamups(db, id);
        purgeUserFromEvents(db, id);
        purgeUserFromBoards(db, id);
        delete db.sanctions[id];
        db.appeals = (db.appeals ?? []).filter((a) => a.user_id !== id);
        db.admins = db.admins.filter((a) => a !== id);
        delete db.adminCampus?.[id];
        save();
        sessionStorage.removeItem(SESSION_KEY);
        authListeners.forEach((l) => l(null, 'SIGNED_OUT'));
      },
    },

    profiles: {
      async getMine() { await delay(); const db = load(); const id = sessionId(); const u = db.users.find((x) => x.id === id); return u ? toProfile(u) : null; },
      async get(id) {
        await delay();
        const db = load(); const m = me(db);
        const u = db.users.find((x) => x.id === id);
        if (!u || (id !== m.id && (isBlockedPair(db, m.id, id) || isRestricted(db, id)))) return null;
        return toProfile(u);
      },
      async getMany(ids) {
        await delay();
        const db = load(); const m = me(db);
        return db.users.filter((u) => ids.includes(u.id) && (u.id === m.id || (!isBlockedPair(db, m.id, u.id) && !isRestricted(db, u.id)))).map(toProfile);
      },
      async update(patch: ProfilePatch) {
        await delay();
        const db = load(); const u = me(db);
        Object.assign(u, patch);
        if (typeof patch.full_name === 'string') u.full_name = cleanName(patch.full_name);
        if (typeof patch.bio === 'string') u.bio = cleanText(patch.bio, true).trim();
        if (patch.interests) u.interests = [...new Set(patch.interests.map((t) => t.trim().toLowerCase()).filter(Boolean))];
        save();
        return toProfile(u);
      },
      async uploadAvatar(file) {
        const url = await fileToDataUrl(file);
        return url;
      },
      async getPrivate() { await delay(); return toPrivate(me(load())); },
      async updatePrivate(patch: PrivatePatch) {
        await delay();
        const db = load(); const u = me(db);
        Object.assign(u, patch);
        save();
        return toPrivate(u);
      },
      async search(f: Partial<PeopleFilters>, page = { limit: 30, offset: 0 }) {
        await delay();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        const pool = db.users.filter((u) => u.id !== m.id && !isBlockedPair(db, m.id, u.id) && !isRestricted(db, u.id));
        const usnById = new Map(pool.map((u) => [u.id, u.usn]));
        const rows = filterPeople(pool.map(toProfile), f, { usnOf: (p) => usnById.get(p.id) })
          .sort((a, b) => a.full_name.localeCompare(b.full_name) || a.id.localeCompare(b.id));
        const limit = Math.min(Math.max(page.limit, 1), 500);   // the server pages at 60; the client asks for several pages at once
        const out = spendSearch(db, m.id, rows, Math.max(page.offset, 0), limit);
        save();
        return out;
      },
      async mutuals(id) {
        await delay();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        const recent = db.circleLog.filter((l) => l.user_id === m.id && l.kind === 'mutual' && l.at > Date.now() - 3600_000);
        if (id && id !== m.id && recent.length >= 300) throw new ApiError('rate_limited');
        db.circleLog.push({ user_id: m.id, kind: 'mutual', at: Date.now() });
        db.circleLog = db.circleLog.filter((l) => l.at > Date.now() - 2 * 86400_000);
        save();
        return mutualConnections(db, m.id, id, { isBlockedPair: (a, b) => isBlockedPair(db, a, b), isRestricted: (u) => isRestricted(db, u) });
      },
      async suggestions(page = { limit: 10, offset: 0 }) {
        await delay();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        if (page.offset > SUGGESTION_LIMITS.maxOffset) return [];
        const recent = db.circleLog.filter((l) => l.user_id === m.id && l.kind === 'suggest' && l.at > Date.now() - 3600_000);
        if (recent.length >= SUGGESTION_LIMITS.callsPerHour) throw new ApiError('rate_limited');
        db.circleLog.push({ user_id: m.id, kind: 'suggest', at: Date.now() });
        db.circleLog = db.circleLog.filter((l) => l.at > Date.now() - 2 * 86400_000);
        save();
        return computeSuggestions(db, m.id, { isBlockedPair: (a, b) => isBlockedPair(db, a, b), isRestricted: (id) => isRestricted(db, id) }, page.limit, page.offset);
      },
    },

    presence: {
      async getMine(): Promise<MyPresence> {
        await delay();
        const db = load(); const u = me(db);
        const p = db.presence[u.id]!;
        return { is_live: p.is_live, ghost: p.ghost, lat: p.lat, lng: p.lng, last_seen: new Date(p.last_seen).toISOString(), live_until: p.live_until ? new Date(p.live_until).toISOString() : null };
      },
      async recordConsent() {
        await delay();
        const db = load(); const u = me(db);
        u.location_consent_at ??= new Date().toISOString();
        save();
      },
      async heartbeat(lat, lng) {
        await delay();
        const db = load(); const u = me(db);
        assertActive(db, u.id);
        if (!u.location_consent_at) throw new ApiError('consent_required');
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new ApiError('invalid_location');
        const p = db.presence[u.id]!;
        // same rule as the presence_expire trigger: past the end time nobody is live until setTimer sets a new one
        if (p.live_until != null && p.live_until <= Date.now()) {
          Object.assign(p, { is_live: false, lat: null, lng: null, last_seen: Date.now() });
          save();
          return p.ghost || insideBounds(lat, lng, CAMPUS.bounds) ? 'ok' : 'outside_campus';
        }
        const prev = p.is_live && p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng, seenAt: p.last_seen } : null;
        p.is_live = true;
        p.last_seen = Date.now();
        if (p.ghost) { p.lat = null; p.lng = null; save(); return 'ok'; }
        if (!insideBounds(lat, lng, CAMPUS.bounds)) { p.lat = null; p.lng = null; save(); return 'outside_campus'; }
        if (isImplausibleJump(prev, { lat, lng }, p.last_seen)) p.unverified_until = p.last_seen + PLAUSIBILITY.unverifiedMs;   // Sa-05
        p.lat = roundCoord(lat); p.lng = roundCoord(lng);
        save();
        return 'ok';
      },
      async stop() {
        await delay();
        const db = load(); const u = me(db);
        Object.assign(db.presence[u.id]!, { is_live: false, lat: null, lng: null, last_seen: Date.now() });
        save();
      },
      async setTimer(minutes) {
        await delay();
        const db = load(); const u = me(db);
        assertActive(db, u.id);
        if (minutes != null && ![15, 30, 60, 120, 240].includes(minutes)) throw new ApiError('invalid_request');
        const p = db.presence[u.id]!;
        p.live_until = minutes == null ? null : Date.now() + minutes * 60_000;
        save();
        return p.live_until ? new Date(p.live_until).toISOString() : null;
      },
      async setGhost(on) {
        await delay();
        const db = load(); const u = me(db);
        const p = db.presence[u.id]!;
        p.ghost = on;
        if (on) { p.lat = null; p.lng = null; }
        save();
      },
      async pins(): Promise<PinsResult> {
        await delay();
        ensureTicker();
        const db = load(); const m = me(db);
        const asOf = new Date().toISOString();
        if (isRestricted(db, m.id)) return { asOf, snapshot: true, pins: [], gone: [] };
        return { asOf, snapshot: true, pins: visiblePins(db, m.id), gone: [] };
      },
      async activeCount() {
        await delay();
        ensureTicker();
        const db = load(); const m = me(db);
        if (isRestricted(db, m.id)) return 0;
        return visiblePins(db, m.id).filter((p) => p.id !== m.id).length;
      },
    },

    connections: {
      async list() {
        await delay();
        const db = load(); const m = me(db);
        if (isRestricted(db, m.id)) return [];   // connections_select hides every row from a restricted account
        return db.connections
          .filter((c) => (c.requester_id === m.id || c.receiver_id === m.id) && !isBlockedPair(db, c.requester_id, c.receiver_id)
          && !isRestricted(db, c.requester_id === m.id ? c.receiver_id : c.requester_id))
          .map((c) => ({ ...c }))
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      },
      async send(receiverId) {
        await delay();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        const now = Date.now();
        const existing = findPair(db.connections, m.id, receiverId);
        checkSend(m.id, receiverId, existing, {
          targetExists: db.users.some((u) => u.id === receiverId),
          blocked: isBlockedPair(db, m.id, receiverId) || isRestricted(db, receiverId),
          sentInLastHour: db.requestLog.filter((r) => r.user_id === m.id && now - r.at < 3600000).length,
          now, cooldownMs: DECLINE_COOLDOWN_MS,
        });
        db.requestLog.push({ user_id: m.id, at: now });
        const stamp = new Date(now).toISOString();
        let row: Connection;
        if (existing) {
          Object.assign(existing, { requester_id: m.id, receiver_id: receiverId, status: 'pending', updated_at: stamp });
          row = existing;
        } else {
          row = { id: uuid(), requester_id: m.id, receiver_id: receiverId, status: 'pending', created_at: stamp, updated_at: stamp };
          db.connections.push(row);
        }
        save();
        return { ...row };
      },
      async respond(id, accept) {
        await delay();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        const c = db.connections.find((x) => x.id === id) ?? null;
        checkRespond(m.id, c);
        if (isBlockedPair(db, c!.requester_id, c!.receiver_id)) throw new ApiError('unavailable');
        c!.status = accept ? 'accepted' : 'declined';
        c!.updated_at = new Date().toISOString();
        save();
        return { ...c! };
      },
      async cancel(id) {
        await delay();
        const db = load(); const m = me(db);
        const c = db.connections.find((x) => x.id === id) ?? null;
        checkCancel(m.id, c);
        db.connections = db.connections.filter((x) => x.id !== id);
        save();
      },
      async unconnect(id) {
        await delay();
        const db = load(); const m = me(db);
        const c = db.connections.find((x) => x.id === id) ?? null;
        checkUnconnect(m.id, c);
        dropPair(db, c!.requester_id, c!.receiver_id);
        save();
      },
      async contacts(otherId): Promise<SharedContacts> {
        await delay();
        const db = load(); const m = me(db);
        const c = findPair(db.connections, m.id, otherId);
        const other = db.users.find((u) => u.id === otherId);
        if (!c || c.status !== 'accepted' || !other || isBlockedPair(db, m.id, otherId)) return {};
        const out: SharedContacts = {};
        if (other.share_email) out.email = other.email;
        if (other.share_phone && other.phone) out.phone = other.phone;
        if (other.share_usn && other.usn) out.usn = other.usn;
        return out;
      },
      subscribe(cb) {
        listeners.add(cb);
        return () => { listeners.delete(cb); };
      },
    },

    safety: {
      async myReports(limit = 30) {
        await delay();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        return reportOutcomes(db, m.id, limit);
      },
      async block(id) {
        await delay();
        const db = load(); const m = me(db);
        if (id === m.id) throw new ApiError('self_request');
        if (!db.users.some((u) => u.id === id)) throw new ApiError('unavailable');
        if (!db.blocks.some((b) => b.blocker_id === m.id && b.blocked_id === id)) {
          db.blocks.push({ blocker_id: m.id, blocked_id: id, created_at: new Date().toISOString() });
        }
        dropPair(db, m.id, id);
        save();
      },
      async unblock(id) {
        await delay();
        const db = load(); const m = me(db);
        db.blocks = db.blocks.filter((b) => !(b.blocker_id === m.id && b.blocked_id === id));
        save();
      },
      async mute(id) {
        await delay();
        const m = me(load());
        if (id === m.id) throw new ApiError('self_request');
        if (!load().users.some((u) => u.id === id)) throw new ApiError('unavailable');
        demoMuted.add(`${m.id}:${id}`);
      },
      async unmute(id) { await delay(); demoMuted.delete(`${me(load()).id}:${id}`); },
      async listMuted() {
        await delay();
        const db = load();
        const mine = `${me(db).id}:`;
        return [...demoMuted].filter((k) => k.startsWith(mine)).map((k) => db.users.find((u) => u.id === k.slice(mine.length)))
          .filter((u): u is NonNullable<typeof u> => !!u)
          .map((u) => ({ id: u.id, full_name: u.full_name, avatar_url: u.avatar_url, created_at: new Date().toISOString() }));
      },
      async listBlocked(): Promise<BlockedUser[]> {
        await delay();
        const db = load(); const m = me(db);
        return db.blocks.filter((b) => b.blocker_id === m.id)
          .map((b) => {
            const u = db.users.find((x) => x.id === b.blocked_id);
            return u ? { id: u.id, full_name: u.full_name, avatar_url: u.avatar_url, created_at: b.created_at } : null;
          })
          .filter((x): x is BlockedUser => x !== null);
      },
      async report(id, reason, category = 'other') {
        await delay();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        if (id === m.id) throw new ApiError('self_request');
        if (!db.users.some((u) => u.id === id)) throw new ApiError('unavailable');
        if (!['harassment', 'stalking', 'impersonation', 'inappropriate', 'spam', 'other'].includes(category)) throw new ApiError('invalid_report');
        if (db.reports.some((r) => r.reporter_id === m.id && r.reported_id === id && r.status === 'open')) throw new ApiError('already_reported');
        const now = Date.now();
        const recent = db.reports.filter((r) => r.reporter_id === m.id && now - new Date(r.created_at).getTime() < 3600000).length;
        if (recent >= 10) throw new ApiError('rate_limited');
        db.reports.push({
          id: uuid(), reporter_id: m.id, reported_id: id, reason: reason.trim(), category, created_at: new Date(now).toISOString(),
          status: 'open', action: null, admin_note: null,
        });
        save();
      },
    },

    chat: {
      async list(withId, before) {
        await delay();
        const db = load(); const m = me(db);
        const c = acceptedConn(db, m.id, withId);
        if (!c || isBlockedPair(db, m.id, withId)) return [];
        return db.messages
          .filter((x) => x.connection_id === c.id && (!before || x.created_at < before))
          .sort((a, b) => a.created_at.localeCompare(b.created_at))
          .slice(-50)
          .map((x) => ({ ...x }));
      },
      async reportMessage(messageId, reason, category = 'other') {
        await delay();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        const msg = db.messages.find((x) => x.id === messageId);
        const conn = msg && db.connections.find((c) => c.id === msg.connection_id && c.status === 'accepted' && (c.requester_id === m.id || c.receiver_id === m.id));
        if (!msg || !conn) throw new ApiError('unavailable');
        if (msg.sender_id === m.id) throw new ApiError('self_request');
        const why = cleanText(reason, true).trim();
        if (why.length < 3 || !['harassment', 'stalking', 'impersonation', 'inappropriate', 'spam', 'other'].includes(category)) throw new ApiError('invalid_report');
        const quote = msg.body.replace(/\s+/g, ' ').slice(0, 200);
        fileReport(db, m.id, msg.sender_id, msg.image_path, category, `Message: "${quote}" - ${why}`, `Photo: "${msg.body.slice(0, 200)}" - ${why}`);
      },
      async send(toId, body) {
        await delay();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        const c = acceptedConn(db, m.id, toId);
        if (!c) throw new ApiError('not_connected');
        if (isBlockedPair(db, m.id, toId) || isRestricted(db, toId)) throw new ApiError('unavailable');
        const text = cleanText(body, true).trim();
        if (text.length < 1 || text.length > 1000) throw new ApiError('invalid_message');
        const now = Date.now();
        if (db.messages.filter((x) => x.sender_id === m.id && now - new Date(x.created_at).getTime() < 60000).length >= 30) {
          throw new ApiError('rate_limited');
        }
        const row: ChatMessage = {
          id: uuid(), connection_id: c.id, sender_id: m.id, body: text, created_at: new Date(now).toISOString(), read_at: null,
        };
        db.messages.push(row);
        save();
        return { ...row };
      },
      async sendImage(toId, photo, caption) {
        const before = load(); const m = me(before);
        assertActive(before, m.id);
        if (!acceptedConn(before, m.id, toId)) throw new ApiError('not_connected');
        if (isBlockedPair(before, m.id, toId) || isRestricted(before, toId)) throw new ApiError('unavailable');
        if ((caption?.trim().length ?? 0) > 300) throw new ApiError('invalid_message');
        assertCanSendPhoto(before, m);
        const row = await (api as Api).chat.send(toId, caption?.trim() || '📷 Photo');
        const db = load();
        const stored = db.messages.find((x) => x.id === row.id);
        const path = demoStorePhoto(photo);
        if (stored) { stored.image_path = path; save(); }
        return { ...row, image_path: path };
      },
      async markRead(withId) {
        const db = load(); const m = me(db);
        const c = acceptedConn(db, m.id, withId);
        if (!c) return;
        let changed = false;
        for (const x of db.messages) {
          if (x.connection_id === c.id && x.sender_id === withId && !x.read_at) { x.read_at = new Date().toISOString(); changed = true; }
        }
        if (changed) save();
      },
      async unreadCounts() {
        await delay();
        const db = load(); const m = me(db);
        const out: Record<string, number> = {};
        if (isRestricted(db, m.id)) return out;
        for (const x of db.messages) {
          if (x.sender_id === m.id || x.read_at) continue;
          const c = db.connections.find((k) => k.id === x.connection_id);
          if (!c || c.status !== 'accepted' || (c.requester_id !== m.id && c.receiver_id !== m.id)) continue;
          if (isBlockedPair(db, c.requester_id, c.receiver_id)) continue;
          out[x.sender_id] = (out[x.sender_id] ?? 0) + 1;
        }
        return out;
      },
      subscribe(cb) {
        listeners.add(cb);
        return () => { listeners.delete(cb); };
      },
      ...boardsApi.reactions,
    },

    circles: circlesApi.circles,
    teamups: teamupsApi.teamups,
    events: eventsApi.events,
    clubs: eventsApi.clubs,
    boards: {
      ...boardsApi.boards,
      async votes(ids) {
        const out: Record<string, { votes: number; mine: boolean }> = {};
        const meId = me(load()).id;
        for (const id of ids.slice(0, 60)) {
          const p = await boardsApi.boards.get(id);
          if (!p || p.kind !== 'notes') continue;
          const set = demoVotes.get(id);
          out[id] = { votes: set?.size ?? 0, mine: !!set?.has(meId) };
        }
        return out;
      },
      async vote(id, on) {
        const p = await boardsApi.boards.get(id);
        if (!p || p.kind !== 'notes' || p.is_mine || p.status !== 'open') throw new ApiError('unavailable');
        const meId = me(load()).id;
        const set = demoVotes.get(id) ?? new Set<string>();
        if (on) set.add(meId); else set.delete(meId);
        demoVotes.set(id, set);
      },
      async photos(ids) {
        const out: Record<string, string> = {};
        for (const id of ids.slice(0, 60)) {
          const path = demoBoardPhotos.get(id);
          if (path && (await boardsApi.boards.get(id))) out[id] = path;
        }
        return out;
      },
      async setPhoto(id, photo) {
        const p = await boardsApi.boards.get(id);
        if (!p || !p.is_mine || p.status !== 'open' || (p.kind !== 'lost' && p.kind !== 'found')) throw new ApiError('unavailable');
        const db = load(); const u = me(db);
        assertNotTooNew(u);
        spendBudget(db, u.id, 'board_photo', 10, DAY_MS);
        save();
        const old = demoBoardPhotos.get(id);
        demoBoardPhotos.set(id, demoStorePhoto(photo));
        demoDropPhoto(old);
      },
      async removePhoto(id) {
        const p = await boardsApi.boards.get(id);
        if (p?.is_mine) { demoDropPhoto(demoBoardPhotos.get(id)); demoBoardPhotos.delete(id); }
      },
      async photoUrl(path) { return demoPhotos.get(path) ?? null; },
      async mentorMatches() {
        await delay();
        const all = await boardsApi.boards.list({ scope: 'all' }, { limit: 50, offset: 0 });
        const mine = all.filter((p) => p.is_mine && p.status === 'open' && (p.kind === 'mentor_offer' || p.kind === 'mentor_ask'));
        const myBranch = me(load()).branch;
        const out: MentorMatch[] = [];
        for (const m of mine) {
          for (const t of all) {
            if (t.is_mine || t.status !== 'open' || t.subject.toLowerCase() !== m.subject.toLowerCase() || t.kind !== (m.kind === 'mentor_ask' ? 'mentor_offer' : 'mentor_ask')) continue;
            out.push({ my_post: m.id, my_kind: m.kind as MentorMatch['my_kind'], id: t.id, title: t.title, subject: t.subject, details: t.details, author_id: t.author_id, author_name: t.author_name,
              author_avatar: t.author_avatar, author_branch: t.author_branch, author_year: t.author_year, same_branch: t.author_branch === myBranch });
          }
        }
        return out.sort((a, b) => Number(b.same_branch) - Number(a.same_branch) || b.author_year - a.author_year).slice(0, 30);
      },
    },

    monitor: {
      async report(r) { await delay(); monitorLib.report(me(load()).id, r); },
      async errors(days) { await delay(); const db = load(); if (!db.admins.includes(me(db).id)) throw new ApiError('forbidden'); return monitorLib.errors(days); },
      async insights(days) {
        await delay(); const db = load(); if (!db.admins.includes(me(db).id)) throw new ApiError('forbidden');
        const V = vload();
        const iso = (x: string | number) => new Date(x).toISOString();
        return monitorLib.insights({
          signups: db.users.map((u) => u.created_at),
          connections: db.connections.filter((c) => c.status === 'accepted').map((c) => c.updated_at),
          messages: db.messages.map((m) => m.created_at),
          posts: [...db.boardPosts.map((p) => p.created_at), ...feedLib.loadFeed().posts.map((p) => p.created_at), ...db.circles.map((c) => c.created_at),
            ...db.teamups.map((x) => x.created_at), ...db.events.map((x) => x.created_at)].map(iso),
          reports: db.reports.map((r) => r.created_at),
          students: db.users.length, verified: db.users.filter((u) => u.is_demo || V.verified.includes(u.id)).length,
          acceptedConnections: db.connections.filter((c) => c.status === 'accepted').length, openReports: db.reports.filter((r) => r.status === 'open').length,
        }, days);
      },
    },

    study: {
      async rooms() { await delay(); return studyLib.roomList(studyEnv()); },
      async create(d) { await delay(); return studyLib.roomCreate(studyEnv(), d); },
      async join(id) { await delay(); studyLib.roomJoin(studyEnv(), id); },
      async leave(id) { await delay(); studyLib.roomLeave(studyEnv(), id); },
      async close(id) { await delay(); studyLib.roomClose(studyEnv(), id); },
      async members(id) { await delay(); return studyLib.roomMembers(studyEnv(), id); },
    },

    timetable: {
      async get() { await delay(); return studyLib.ttGet(studyEnv()); },
      async save(slots) { await delay(); studyLib.ttSave(studyEnv(), slots); },
      async setShare(on) { await delay(); studyLib.ttShare(studyEnv(), on); },
      async overlap(otherId) { await delay(); return studyLib.ttOverlap(studyEnv(), otherId); },
    },

    vibeResult: {
      async mine() { await delay(); return demoVibe.get(me(load()).id) ?? null; },
      async of(userId) {
        await delay();
        const db = load(); const m = me(db);
        if (userId !== m.id && (isBlockedPair(db, m.id, userId) || isRestricted(db, userId))) return null;
        return demoVibe.get(userId) ?? null;
      },
      async save(top, runnerUp) {
        await delay();
        if (!(VIBES as readonly string[]).includes(top) || (runnerUp != null && (runnerUp === top || !(VIBES as readonly string[]).includes(runnerUp)))) throw new ApiError('invalid_request');
        demoVibe.set(me(load()).id, { top_vibe: top, runner_up: runnerUp, taken_at: new Date().toISOString() });
      },
    },

    savedFilters: {
      async list() {
        await delay();
        return (demoSaved.get(me(load()).id) ?? []).slice().reverse();
      },
      async save(name, filters) {
        await delay();
        const m = me(load());
        const n = cleanName(name).trim();
        if (n.length < 1 || n.length > 30) throw new ApiError('invalid_request');
        const cur = demoSaved.get(m.id) ?? [];
        if (cur.length >= SAVED_FILTER_MAX) throw new ApiError('rate_limited');
        const row = { id: `sf-${Date.now()}-${cur.length}`, name: n, filters: sanitizeFilters(filters), created_at: new Date().toISOString() };
        demoSaved.set(m.id, [...cur, row]);
        return row.id;
      },
      async remove(id) {
        await delay();
        const mid = me(load()).id;
        demoSaved.set(mid, (demoSaved.get(mid) ?? []).filter((x) => x.id !== id));
      },
    },

    groupChat: {
      async list(scope, id, before) {
        await delay(); syncGroup();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        assertGroupMember(db, scope, id, m.id);
        return demoGroup.filter((g) => g.scope === scope && g.scope_id === id && (!before || g.created_at < before))
          .filter((g) => g.sender_id === m.id || (!demoMuted.has(`${m.id}:${g.sender_id}`) && !db.blocks.some((b) => (b.blocker_id === m.id && b.blocked_id === g.sender_id) || (b.blocker_id === g.sender_id && b.blocked_id === m.id))))
          .map((g) => {
            const u = db.users.find((x) => x.id === g.sender_id);
            return { id: g.id, sender_id: g.sender_id, sender_name: u?.full_name ?? 'Student', sender_avatar: u?.avatar_url ?? null,
              body: g.deleted ? '' : g.body, created_at: g.created_at, deleted: g.deleted, mine: g.sender_id === m.id, can_delete: !g.deleted && (g.sender_id === m.id || isGroupManager(db, scope, id, m.id)), image_path: g.deleted ? null : g.image_path ?? null };
          }).slice(-50);   // newest page, as the server does
      },
      async send(scope, id, body) {
        await delay(); syncGroup();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        assertGroupMember(db, scope, id, m.id);
        const b = cleanText(body, true).trim();
        if (b.length < 1 || b.length > 1000) throw new ApiError('invalid_message');
        if (demoGroup.filter((g) => g.sender_id === m.id && Date.parse(g.created_at) > Date.now() - 60_000).length >= 20) throw new ApiError('rate_limited');
        pushGroupMessage(m.id, scope, id, b);
      },
      async remove(messageId) {
        await delay(); syncGroup();
        const db = load(); const m = me(db);
        const g = demoGroup.find((x) => x.id === messageId);
        if (!g || g.deleted) return;
        if (g.sender_id !== m.id && !(isGroupMember(db, g.scope, g.scope_id, m.id) && isGroupManager(db, g.scope, g.scope_id, m.id))) throw new ApiError('forbidden');
        g.deleted = true;
        saveGroup();
      },
      async sendImage(scope, id, photo, caption) {
        await delay(); syncGroup();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        assertGroupMember(db, scope, id, m.id);
        const text = cleanText(caption ?? '', true).trim();
        if (text.length > 300) throw new ApiError('invalid_message');
        assertCanSendPhoto(db, m);
        pushGroupMessage(m.id, scope, id, text || '📷 Photo', demoStorePhoto(photo));
      },
      async unread() {
        await delay(); syncGroup();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        const groups: { scope: GroupScope; id: string; name: string }[] = [
          ...db.circles.map((c) => ({ scope: 'circle' as const, id: c.id, name: c.name })),
          ...db.events.map((e) => ({ scope: 'event' as const, id: e.id, name: e.title })),
          ...db.teamups.map((t) => ({ scope: 'teamup' as const, id: t.id, name: t.title })),
        ].filter((g) => isGroupMember(db, g.scope, g.id, m.id));
        return groups.map(({ scope, id, name }) => {
          const k = `${scope}:${id}`;
          const rows = demoGroup.filter((g) => g.scope === scope && g.scope_id === id);
          const since = demoRead[`${m.id}:${k}`] ?? new Date(Date.now() - 3 * DAY_MS).toISOString();   // never opened: the last 3 days
          const unread = rows.filter((g) => !g.deleted && g.sender_id !== m.id && g.created_at > since && !demoMuted.has(`${m.id}:${g.sender_id}`)
            && !isBlockedPair(db, m.id, g.sender_id)).length;
          return { scope, scope_id: id, name, unread, last_at: rows[rows.length - 1]?.created_at ?? null, notify: !demoQuiet[`${m.id}:${k}`] };
        }).sort((a, b) => (b.last_at ?? '').localeCompare(a.last_at ?? '')).slice(0, 100);
      },
      async markRead(scope, id) {
        await delay(); syncGroup();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        assertGroupMember(db, scope, id, m.id);
        demoRead[`${m.id}:${scope}:${id}`] = new Date().toISOString();
        saveGroup();
      },
      async setNotify(scope, id, notify) {
        await delay(); syncGroup();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        assertGroupMember(db, scope, id, m.id);
        const k = `${m.id}:${scope}:${id}`;
        demoRead[k] ??= new Date().toISOString();   // the SQL creates the read row, so the group counts as read from now
        if (notify) delete demoQuiet[k]; else demoQuiet[k] = true;
        saveGroup();
      },
      subscribe() { return () => undefined; },
      async report(messageId, reason) {
        await delay(); syncGroup();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        const g = demoGroup.find((x) => x.id === messageId);
        if (!g || g.deleted || !isGroupMember(db, g.scope, g.scope_id, m.id)) throw new ApiError('unavailable');
        if (g.sender_id === m.id) throw new ApiError('self_request');
        const why = cleanText(reason, true).trim();
        if (why.length < 3) throw new ApiError('invalid_report');
        const tag = `[group chat · ${g.scope}]`, body = g.body.slice(0, 150).replace(/\n/g, ' ');
        fileReport(db, m.id, g.sender_id, g.image_path ?? null, 'other', `${tag} "${body}" — ${why}`, `${tag} photo "${body}" — ${why}`);
      },
    },

    media: { async url(path) { return demoPhotos.get(path) ?? null; } },

    appeals: {
      async mine() {
        await delay();
        const db = load(); const id = me(db).id;
        const a = (db.appeals ?? []).filter((x) => x.user_id === id).at(-1);
        return a ? { status: a.status, created_at: a.created_at, decision_note: a.decision_note } : null;
      },
      async submit(message) {   // no assertActive: a restricted person must be able to appeal
        await delay();
        const db = load(); const id = me(db).id;
        if (!isRestricted(db, id)) throw new ApiError('invalid_request');
        const text = message.trim();
        if (text.length < 10 || text.length > 1000) throw new ApiError('invalid_message');
        const mine = (db.appeals ??= []).filter((x) => x.user_id === id);
        if (mine.filter((x) => Date.parse(x.created_at) > Date.now() - 7 * 86400000).length >= 2) throw new ApiError('rate_limited');
        if (mine.some((x) => x.status === 'pending')) throw new ApiError('invalid_request');
        db.appeals.push({ id: uuid(), user_id: id, message: text, status: 'pending', created_at: new Date().toISOString(), decision_note: null });
        save();
      },
      async adminList(status) {
        await delay();
        const db = load();
        if (!db.admins.includes(me(db).id)) throw new ApiError('forbidden');
        const mod = me(db).id;
        return (db.appeals ?? []).filter((a) => (status === 'all' || a.status === status) && adminCan(db, mod, a.user_id)).sort(queueOrder).slice(0, 50).map((a) => ({   // stored oldest first
          ...a, user_name: db.users.find((u) => u.id === a.user_id)?.full_name ?? 'Former student',
          sanction: db.sanctions[a.user_id]?.status ?? null, sanction_note: db.sanctions[a.user_id]?.note ?? null,
        }));
      },
      async adminDecide(appealId, reverse, note) {
        await delay();
        const db = load();
        if (!db.admins.includes(me(db).id)) throw new ApiError('forbidden');
        const a = (db.appeals ?? []).find((x) => x.id === appealId && x.status === 'pending');
        if (!a || !adminCan(db, me(db).id, a.user_id)) throw new ApiError('invalid_request');
        a.status = reverse ? 'reversed' : 'upheld';
        a.decided_at = new Date().toISOString();
        a.decision_note = (note ?? '').trim().slice(0, 300) || null;
        if (reverse) delete db.sanctions[a.user_id];
        save();
      },
    },

    push: {
      async register() { await delay(); },
      async unregister() { await delay(); },
    },

    feedback: {
      async send(kind, body, page) {
        await delay();
        const db = load(); const m = me(db);
        assertActive(db, m.id);
        const text = cleanText(body, true).replace(/\s+/g, ' ').trim();
        if (!['bug', 'idea', 'other'].includes(kind) || text.length < FEEDBACK_MIN || text.length > FEEDBACK_MAX) throw new ApiError('invalid_request');
        const list = (db.feedback ??= []);
        if (list.filter((f) => f.user_id === m.id && Date.now() - new Date(f.created_at).getTime() < 86400000).length >= 5) throw new ApiError('rate_limited');
        list.push({ id: uuid(), user_id: m.id, kind, body: text, page: page ? page.slice(0, 60) : null, status: 'new', created_at: new Date().toISOString() });
        save();
      },
      async adminList(status) {
        await delay();
        const db = load(); const m = me(db);
        if (!db.admins.includes(m.id)) throw new ApiError('forbidden');
        return (db.feedback ?? []).filter((f) => f.status === status && adminCan(db, m.id, f.user_id)).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 100)
          .map((f) => ({ id: f.id, kind: f.kind, body: f.body, page: f.page, status: f.status, created_at: f.created_at, author_name: db.users.find((u) => u.id === f.user_id)?.full_name ?? 'Someone' }));
      },
      async adminDone(id) {
        await delay();
        const db = load(); const m = me(db);
        if (!db.admins.includes(m.id)) throw new ApiError('forbidden');
        const f = (db.feedback ?? []).find((x) => x.id === id && x.status === 'new');
        if (!f || !adminCan(db, m.id, f.user_id)) throw new ApiError('not_found');
        f.status = 'done';
        save();
      },
    },

    feed: {
      /** On in the demo; `vl-demo-feed` = 'off' previews the launch setting. */
      async enabled() { return localStorage.getItem('vl-demo-feed') !== 'off'; },
      async list(kind, page) { await delay(); return localStorage.getItem('vl-demo-feed') === 'off' ? [] : feedLib.feedList(feedEnv(), kind, page); },
      async post(d) { await delay(); if (localStorage.getItem('vl-demo-feed') === 'off') throw new ApiError('feed_off'); return feedLib.feedPost(feedEnv(), d); },
      async vote(id, option) { await delay(); feedLib.feedVote(feedEnv(), id, option); },
      async heart(id, on) { await delay(); feedLib.feedHeart(feedEnv(), id, on); },
      async remove(id) { await delay(); feedLib.feedRemove(feedEnv(), id); },
      async report(id, reason) { await delay(); feedLib.feedReport(feedEnv(), id, reason); },
      async adminPending() { await delay(); return feedLib.adminPending(feedEnv()); },
      async adminDecide(id, approve, note) { await delay(); feedLib.adminDecide(feedEnv(), id, approve, note); },
      async adminReports(status) { await delay(); return feedLib.adminReports(feedEnv(), status); },
      async adminAct(reportId, action, note) { await delay(); feedLib.adminAct(feedEnv(), reportId, action, note); },
      async adminReveal(postId, note) { await delay(); return feedLib.adminReveal(feedEnv(), postId, note); },
    },

    milestones: {
      async mine() {
        await delay();
        const db = load(); const m = me(db);
        const V = vload();
        return {
          connections: db.connections.filter((c) => c.status === 'accepted' && (c.requester_id === m.id || c.receiver_id === m.id)).length,
          circles: db.circleMembers.filter((x) => x.user_id === m.id).length,
          hosted: db.events.filter((e) => e.host_id === m.id && e.status !== 'hidden').length,
          going: db.eventRsvps.filter((r) => r.user_id === m.id && r.status === 'going').length,
          checked_in: db.eventRsvps.filter((r) => r.user_id === m.id && !!r.checked_in_at).length,
          vibe_done: demoVibe.has(m.id), verified: m.is_demo || V.verified.includes(m.id),
          filled: !!m.bio.trim() && m.interests.length >= 3 && m.vibes.length >= 1,
        };
      },
    },

    verification: {
      async mine() {
        await delay();
        const m = me(load());
        const V = vload();
        const mine = V.rows.filter((r) => r.user_id === m.id && r.status !== 'cancelled').sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
        const decided = V.rows.filter((r) => r.decided_by && r.decided_at && r.status !== 'cancelled');
        const typical = decided.length >= 5 ? Math.round(median(decided.map((r) => (Date.parse(r.decided_at!) - Date.parse(r.created_at)) / 3_600_000)) * 10) / 10 : null;
        return { verification: V.verified.includes(m.id) ? 'moderator' : m.is_demo ? 'listed' : 'none', has_usn: !!m.usn, typical_hours: typical,
          request: mine ? { id: mine.id, method: mine.method, status: mine.status, created_at: mine.created_at, decision_note: mine.decision_note } : null };
      },
      async statusOf(ids) {
        await delay();
        const db = load(); const V = vload();
        const out: Record<string, VerificationLevel> = {};
        for (const id of ids) { const u = db.users.find((x) => x.id === id); if (u) out[id] = V.verified.includes(id) ? 'moderator' : u.is_demo ? 'listed' : 'none'; }
        return out;
      },
      async setUsn(value) {
        await delay();
        const db = load(); const m = me(db);
        if (m.usn) throw new ApiError('already_has_usn');
        const usn = normalizeUsn(value);
        if (validateUsn(usn)) throw new ApiError('invalid_usn');
        if (db.users.some((u) => u.usn === usn)) throw new ApiError('usn_taken');
        m.usn = usn;
        save();
      },
      async request(method, note = '') { await demoVerifSubmit(method, note, null); },
      async requestWithId(photo, note = '') { await demoVerifSubmit('id_card', note, await readAsDataUrl(photo)); },
      async cancelRequest() {
        await delay();
        const V = vload();
        const r = V.rows.find((x) => x.user_id === me(load()).id && x.status === 'pending');
        if (r) { r.status = 'cancelled'; r.decided_at = new Date().toISOString(); r.photo = null; vsave(V); }
      },
      async startCollegeEmail() { throw new ApiError('unavailable', 'Email confirmation is not available in demo mode.'); },
      async adminRequests(status) {
        await delay();
        const db = load();
        if (!db.admins.includes(me(db).id)) throw new ApiError('forbidden');
        const mod = me(db).id;
        return vload().rows.filter((r) => r.status !== 'cancelled' && (status === 'all' || r.status === status) && adminCan(db, mod, r.user_id))
          .sort(queueOrder).slice(0, 100).map(({ photo: _p, decided_by: _d, ...r }) => r) as AdminVerificationRequest[];
      },
      async adminDecide(id, approve, note) {
        await delay();
        const db = load(); const m = me(db);
        if (!db.admins.includes(m.id)) throw new ApiError('forbidden');
        const V = vload();
        const r = V.rows.find((x) => x.id === id);
        if (!r || !adminCan(db, m.id, r.user_id)) throw new ApiError('not_found');
        if (r.status !== 'pending') throw new ApiError('invalid_transition');
        if (r.user_id === m.id) throw new ApiError('forbidden');
        Object.assign(r, { status: approve ? 'approved' : 'rejected', decided_at: new Date().toISOString(), decided_by: m.id, decision_note: note?.trim().slice(0, 200) || null, photo: null });
        if (approve && !V.verified.includes(r.user_id)) V.verified.push(r.user_id);
        vsave(V);
      },
      async adminPhoto(id) {
        await delay();
        const db = load(); const m = me(db);
        if (!db.admins.includes(m.id)) throw new ApiError('forbidden');
        const V = vload();
        const r = V.rows.find((x) => x.id === id);
        if (!r || !adminCan(db, m.id, r.user_id) || r.status !== 'pending' || !r.photo || r.user_id === m.id) throw new ApiError('not_found');
        V.views.push({ request: id, admin: m.id }); vsave(V);
        return r.photo;
      },
      async adminStats(sla) {
        await delay();
        const db = load();
        if (!db.admins.includes(me(db).id)) throw new ApiError('forbidden');
        const now = Date.now(), H = 3_600_000;
        const V = vload();
        const mod = me(db).id;
        const rows = V.rows.filter((r) => adminCan(db, mod, r.user_id));
        const pend = rows.filter((r) => r.status === 'pending');
        const dec = rows.filter((r) => (r.status === 'approved' || r.status === 'rejected') && r.decided_at).map((r) => ({ ...r, h: (Date.parse(r.decided_at!) - Date.parse(r.created_at)) / H }));
        const r1 = (n: number) => Math.round(n * 10) / 10;
        const by = new Map<string, number[]>();
        for (const d of dec) by.set(d.decided_by ?? '', [...(by.get(d.decided_by ?? '') ?? []), d.h]);
        return {
          pending: pend.length, overdue: pend.filter((r) => now - Date.parse(r.created_at) > sla * H).length,
          oldest_hours: pend.length ? r1((now - Math.min(...pend.map((r) => Date.parse(r.created_at)))) / H) : null,
          decided_7d: dec.filter((d) => now - Date.parse(d.decided_at!) < 7 * 24 * H).length, decided_30d: dec.length,
          median_hours: dec.length ? r1(median(dec.map((d) => d.h))) : null,
          within_sla_pct: dec.length ? Math.round(100 * dec.filter((d) => d.h <= sla).length / dec.length) : null,
          moderators: [...by].map(([id, hs]) => ({ name: db.users.find((u) => u.id === id)?.full_name ?? 'Moderator', decided: hs.length, median_hours: r1(median(hs)) })).sort((a, b) => b.decided - a.decided),
        };
      },
    },

    moderation: {
      async reportPhotos(ids) {
        const db = load(); const mod = me(db).id; if (!db.admins.includes(mod)) throw new ApiError('forbidden');
        return (db.reportPhotos ?? []).filter((p) => ids.includes(p.report_id) && db.reports.some((r) => r.id === p.report_id && r.status === 'open' && adminCan(db, mod, r.reported_id, r.reporter_id)))
          .map(({ report_id, path, note, held_at }) => ({ report_id, path: held_at && Date.now() - Date.parse(held_at) > 90 * 86_400_000 ? null : path, note }));
      },
      ...circlesApi.moderation,
      ...teamupsApi.moderation,
      ...eventsApi.moderation,
      ...boardsApi.moderation,
      async myStatus(): Promise<AccountStatus> {
        await delay();
        const db = load(); const m = me(db);
        const sn = db.sanctions[m.id];
        if (!sn) return { status: 'active' };
        if (sn.status === 'warned') return { status: 'warned', note: sn.note };
        return isRestricted(db, m.id) ? { status: sn.status, until: sn.until, note: sn.note } : { status: 'active' };
      },
      async ackWarning() {
        const db = load(); const m = me(db);
        if (db.sanctions[m.id]?.status === 'warned') { delete db.sanctions[m.id]; save(); }
      },
      async amIAdmin() { await delay(); const db = load(); return db.admins.includes(me(db).id); },
      async reports(status): Promise<AdminReport[]> {
        await delay();
        const db = load(); const m = me(db);
        if (!db.admins.includes(m.id)) throw new ApiError('forbidden');
        const name = (id: string) => db.users.find((u) => u.id === id)?.full_name ?? 'Unknown';
        return db.reports
          .filter((r) => (status === 'all' || r.status === status) && adminCan(db, m.id, r.reported_id, r.reporter_id))
          .sort((a, b) => Number(b.category === 'stalking' && b.status === 'open') - Number(a.category === 'stalking' && a.status === 'open') || b.created_at.localeCompare(a.created_at))
          .slice(0, 200)
          .map((r) => {
            const reported = db.users.find((u) => u.id === r.reported_id);
            const sn = db.sanctions[r.reported_id];
            return {
              id: r.id, reason: r.reason, created_at: r.created_at, status: r.status, action: r.action, admin_note: r.admin_note,
              reporter_id: r.reporter_id, reporter_name: name(r.reporter_id),
              reported_id: r.reported_id, reported_name: name(r.reported_id), reported_avatar: reported?.avatar_url ?? null,
              reported_report_count: db.reports.filter((x) => x.reported_id === r.reported_id).length,
              category: r.category ?? 'other',
              distinct_reporters: new Set(db.reports.filter((x) => x.reported_id === r.reported_id).map((x) => x.reporter_id)).size,
              reported_state: sn && (sn.status !== 'suspended' || isRestricted(db, r.reported_id)) ? sn.status : 'active',
            };
          });
      },
      async act(reportId: string, action: AdminAction, opts) {
        await delay();
        const db = load(); const m = me(db);
        if (!db.admins.includes(m.id)) throw new ApiError('forbidden');
        const r = db.reports.find((x) => x.id === reportId);
        if (!r || !adminCan(db, m.id, r.reported_id, r.reporter_id)) throw new ApiError('not_found');
        if (!['dismiss', 'warn', 'suspend', 'ban', 'remove_photo', 'restore'].includes(action)) throw new ApiError('invalid_action');
        if (r.status !== 'open' && action !== 'restore') throw new ApiError('invalid_transition');
        if (action !== 'dismiss' && (r.reported_id === m.id || db.admins.includes(r.reported_id))) throw new ApiError('forbidden');
        const note = opts?.note?.trim() || null;
        const target = r.reported_id;
        const cur = db.sanctions[target];
        if (action === 'warn') {
          db.sanctions[target] = cur && cur.status !== 'warned' ? { ...cur, note } : { status: 'warned', until: null, note };
        } else if (action === 'suspend') {
          const days = Math.min(Math.max(opts?.days ?? 7, 1), 365);
          db.sanctions[target] = cur?.status === 'banned' ? { ...cur, note }
            : { status: 'suspended', until: new Date(Date.now() + days * 86400000).toISOString(), note };
        } else if (action === 'ban') {
          db.sanctions[target] = { status: 'banned', until: null, note };
        } else if (action === 'remove_photo') {
          const u = db.users.find((x) => x.id === target);
          if (u) u.avatar_url = null;
        } else if (action === 'restore') {
          delete db.sanctions[target];
        }
        if (action === 'suspend' || action === 'ban') {
          const p = db.presence[target];
          if (p) Object.assign(p, { is_live: false, lat: null, lng: null });
        }
        r.status = action === 'dismiss' ? 'dismissed' : 'actioned';
        r.action = action;
        r.admin_note = note;
        save();
      },
    },
  };
  return api;
}
