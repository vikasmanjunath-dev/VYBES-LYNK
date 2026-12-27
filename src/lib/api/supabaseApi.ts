import { cleanName, cleanText } from '../text';
import { sanitizeFilters } from '../filters';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ApiError, toApiError } from '../errors';
import { inPages } from './inPages';
import {
  PROFILE_COLUMNS,
  type MentorMatch, type StudyRoom, type StudyRoomMember, type TimetableSlot,
  type ClientErrorRow, type Insights,
  type AccountStatus, type AdminAction, type AdminBoardReport, type AdminCircleReport, type BoardPost, type ChatReaction, type AdminEventReport, type CampusEvent, type AdminReport, type AdminTeamupReport, type Teamup, type TeamupMember, type TeamupResponse, type Circle, type CircleAction, type CircleMember, type BlockedUser, type ChatMessage, type Connection, type MapPin, type MyPresence, type PeopleFilters,
  type ReportOutcome, type PrivatePatch, type PrivateSettings, type Profile, type ProfilePatch, type ReportCategory, type SharedContacts, type SignUpInput, type Suggestion, type OnboardingInput,
  type AdminAppeal, type AdminVerificationRequest, type GroupMessage, type GroupScope, type GroupUnread, type MutedUser, type SavedFilter, type VibeResult, type EventStats, type OfficialClub, type ClubEvent, type ClubAnnouncement, type ClubNotice, type FeedbackNote, type MyAppeal, type MyVerification, type VerificationStats, type MyMilestones, type FeedPost, type FeedDraft, type AdminFeedPending, type AdminFeedReport, type VerificationLevel, type VerificationMethod,
} from '../types';
import { normalizeUsn } from '../validation';
import { appOrigin, authParams, AUTH_CALLBACK, isNative } from '../native';
import { within } from '../within';
import type { Api } from './types';

/** When this device last opened Google sign-in from the app; the return link is accepted only for a while after. */
const OAUTH_STARTED = 'vl-oauth-started';
const OAUTH_WINDOW_MS = 10 * 60_000;
const PRIVATE_COLUMNS = 'usn, age, show_age, visibility, phone, share_email, share_phone, share_usn, location_consent_at';
const CONNECTION_COLUMNS = 'id, requester_id, receiver_id, status, created_at, updated_at';

/** Unwraps a Supabase response, converting errors to ApiError. */
function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw toApiError(res.error);
  return res.data as T;
}

/** A list from an RPC that an older database may not have yet: that means "none"; any other failure is thrown. */
function unwrapOptional<T>(res: { data: unknown; error: { message: string; code?: string } | null }): T[] {
  if (res.error && ['PGRST202', '42883'].includes(res.error.code ?? '')) return [];
  return unwrap(res as { data: T[] | null; error: { message: string } | null }) ?? [];
}

/** A truncated or mistyped link carries an id Postgres cannot read (22P02): the thing is simply not there. */
function found<T>(res: { data: unknown; error: { message: string; code?: string } | null }): T | null {
  return res.error?.code === '22P02' ? null : unwrap(res as { data: T | null; error: { message: string } | null });
}

function cleanPatch<T extends { full_name?: string; bio?: string; interests?: string[] }>(p: T): T {
  const o = { ...p };
  if (typeof o.full_name === 'string') o.full_name = cleanName(o.full_name);
  if (typeof o.bio === 'string') o.bio = cleanText(o.bio, true).trim();
  if (Array.isArray(o.interests)) o.interests = o.interests.map((t) => cleanText(t));
  return o;
}

const signedCache = new Map<string, { url: string; exp: number }>();

export function createSupabaseApi(url: string, anonKey: string): Api {
  /** Uploads a prepared photo to the private chat-media bucket and returns its path. */
  async function uploadChatPhoto(folder: string, photo: Blob, bucket: 'chat-media' | 'board-media' | 'verify-media' = 'chat-media'): Promise<string> {
    const name = `${crypto.randomUUID().replace(/-/g, '')}.jpg`;
    const path = `${folder}/${name}`;
    const { error } = await sb.storage.from(bucket).upload(path, photo, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new ApiError(/row-level|policy|not allowed|403/i.test(error.message) ? 'forbidden' : 'unknown');
    return path;
  }
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });

  async function uid(): Promise<string> {
    const { data } = await sb.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw toApiError({ message: 'not_authenticated' });
    return id;
  }

  const api: Api = {
    mode: 'supabase',

    auth: {
      async getUserId() {
        const { data } = await sb.auth.getSession();
        return data.session?.user.id ?? null;
      },
      onChange(cb) {
        const { data } = sb.auth.onAuthStateChange((event, session) => {
          if (event === 'PASSWORD_RECOVERY') cb(session?.user.id ?? null, 'PASSWORD_RECOVERY');
          else if (event === 'SIGNED_OUT') cb(null, 'SIGNED_OUT');
          else if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') {
            cb(session?.user.id ?? null, session ? 'SIGNED_IN' : 'SIGNED_OUT');
          }
        });
        return () => data.subscription.unsubscribe();
      },
      async signUp(i: SignUpInput) {
        const { data, error } = await sb.auth.signUp({
          email: i.email.trim().toLowerCase(),
          password: i.password,
          options: {
            emailRedirectTo: appOrigin(),
            data: {
              full_name: cleanName(i.fullName), usn: normalizeUsn(i.usn),
              branch: i.branch, course: i.course, year: i.year, age: i.age, accepted_terms: i.acceptedTerms,
              ...(i.noUsn ? { no_usn: 'true' } : {}),
            },
          },
        });
        if (error) throw toApiError(error);
        return { needsEmailConfirmation: !data.session };
      },
      async signIn(email, password) {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (error) throw toApiError(error);
      },
      async signInWithGoogle() {
        if (isNative) {
          // Google blocks sign-in inside embedded web views: use the system browser and come back through a deep link
          const { data, error } = await sb.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: AUTH_CALLBACK, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
          });
          if (error) throw toApiError(error);
          localStorage.setItem(OAUTH_STARTED, String(Date.now()));   // before the browser opens: Android may restart the app meanwhile
          if (data?.url) { const { Browser } = await import('@capacitor/browser'); await Browser.open({ url: data.url }); }
          return;
        }
        const { error } = await sb.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: appOrigin(), queryParams: { prompt: 'select_account' } },
        });
        if (error) throw toApiError(error);
      },
      async handleAuthUrl(url: string) {
        // Any app or web page can open our link scheme. Only the answer to a sign-in started here is accepted,
        // otherwise a link could sign someone into a stranger's account.
        const started = Number(localStorage.getItem(OAUTH_STARTED) ?? 0);
        if (!(Date.now() - started <= OAUTH_WINDOW_MS)) return false;
        localStorage.removeItem(OAUTH_STARTED);
        const a = authParams(url);
        if (a.error) throw toApiError({ message: a.error });
        if (a.code) { const { error } = await sb.auth.exchangeCodeForSession(a.code); if (error) throw toApiError(error); return true; }
        if (a.access_token && a.refresh_token) {
          const { error } = await sb.auth.setSession({ access_token: a.access_token, refresh_token: a.refresh_token });
          if (error) throw toApiError(error);
          return true;
        }
        return false;
      },
      async needsOnboarding() {
        const { data, error } = await sb.rpc('needs_onboarding');
        if (error) throw toApiError(error);
        return data === true;
      },
      async completeProfile(i: OnboardingInput) {
        unwrap(await sb.rpc('complete_profile', {
          p_full_name: cleanName(i.fullName), p_usn: normalizeUsn(i.usn), p_branch: i.branch, p_course: i.course,
          p_year: i.year, p_age: i.age, p_accepted_terms: i.acceptedTerms, p_no_usn: i.noUsn === true,
        }));
      },
      async signOut() {
        // Stop sharing before leaving; ignore failures (e.g. already signed out)
        try { await within(3000, sb.rpc('stop_live')); } catch { /* offline or slow: the server clears a silent position by itself */ }
        const { error } = await sb.auth.signOut();
        if (error) throw toApiError(error);
      },
      async requestPasswordReset(email) {
        const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
          redirectTo: `${appOrigin()}/reset-password`,
        });
        if (error) throw toApiError(error);
      },
      async updatePassword(password) {
        const { error } = await sb.auth.updateUser({ password });
        if (error) throw toApiError(error);
      },
      async exportMyData() {
        return unwrap<Record<string, unknown>>(await sb.rpc('export_my_data'));
      },
      async deleteAccount() {
        const id = await uid();
        // Remove avatar files through the Storage API (direct SQL deletes on storage tables are blocked by Supabase)
        try {
          const { data: files } = await sb.storage.from('avatars').list(id);
          if (files?.length) await sb.storage.from('avatars').remove(files.map((f) => `${id}/${f.name}`));
        } catch { /* best effort */ }
        unwrap(await sb.rpc('delete_my_account'));
        await sb.auth.signOut({ scope: 'local' });
      },
    },

    profiles: {
      async getMine() {
        const id = await uid();
        const res = await sb.from('profiles').select(PROFILE_COLUMNS).eq('id', id).maybeSingle();
        return unwrap<Profile | null>(res);
      },
      async get(id) {
        const res = await sb.from('profiles').select(PROFILE_COLUMNS).eq('id', id).maybeSingle();
        return found<Profile>(res);
      },
      async getMany(ids) {
        if (!ids.length) return [];
        const res = await sb.from('profiles').select(PROFILE_COLUMNS).in('id', ids);
        return unwrap<Profile[]>(res) ?? [];
      },
      async update(patch: ProfilePatch) {
        const id = await uid();
        const res = await sb.from('profiles').update(cleanPatch(patch)).eq('id', id).select(PROFILE_COLUMNS).single();
        return unwrap<Profile>(res);
      },
      async uploadAvatar(file) {
        const id = await uid();
        const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
        const path = `${id}/avatar-${Date.now()}.${ext}`;
        const up = await sb.storage.from('avatars').upload(path, file, { contentType: file.type, upsert: true });
        if (up.error) throw toApiError(up.error);
        // clean up older avatar files (best effort)
        try {
          const { data: files } = await sb.storage.from('avatars').list(id);
          // the photo the profile shows stays: if saving the new one fails it must still load (the database queues it on replace)
          const { data: row } = await sb.from('profiles').select('avatar_url').eq('id', id).maybeSingle();
          const shown = String((row as { avatar_url?: string | null } | null)?.avatar_url ?? '');
          const old = (files ?? []).map((f) => `${id}/${f.name}`).filter((p) => p !== path && !shown.endsWith(`/${p}`));
          if (old.length) await sb.storage.from('avatars').remove(old);
        } catch { /* ignore */ }
        return sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      },
      async getPrivate() {
        const id = await uid();
        const res = await sb.from('profile_private').select(PRIVATE_COLUMNS).eq('user_id', id).single();
        return unwrap<PrivateSettings>(res);
      },
      async updatePrivate(patch: PrivatePatch) {
        const id = await uid();
        const res = await sb.from('profile_private').update(patch).eq('user_id', id).select(PRIVATE_COLUMNS).single();
        return unwrap<PrivateSettings>(res);
      },
      async search(f: Partial<PeopleFilters>, page = { limit: 30, offset: 0 }) {
        return inPages(page, 60, async (p_limit, p_offset) => unwrap<Profile[]>(await sb.rpc('search_people', {
          p_query: f.query?.trim() || null,
          p_branch: f.branch || null,
          p_course: f.course || null,
          p_year: f.year ?? null,
          p_age_min: f.ageMin ?? null,
          p_age_max: f.ageMax ?? null,
          p_interests: f.interests?.length ? f.interests : null,
          p_vibes: f.vibes?.length ? f.vibes : null,
          p_limit,
          p_offset,
        })) ?? []);
      },
      async suggestions(page = { limit: 10, offset: 0 }) {
        const res = await sb.rpc('suggested_people', { p_limit: page.limit, p_offset: page.offset });
        return unwrap<Suggestion[]>(res) ?? [];
      },
      async mutuals(id) {
        const rows = unwrap<{ user_id: string; full_name: string; avatar_url: string | null; total: number }[]>(await sb.rpc('mutual_connections', { p_other: id })) ?? [];
        return { total: rows[0]?.total ?? 0, people: rows.map((r) => ({ user_id: r.user_id, full_name: r.full_name, avatar_url: r.avatar_url })) };
      },
    },

    presence: {
      async getMine() {
        const id = await uid();
        const res = await sb.from('presence').select('is_live, ghost, lat, lng, last_seen, live_until').eq('user_id', id).single();
        return unwrap<MyPresence>(res);
      },
      async recordConsent() {
        unwrap(await sb.rpc('record_location_consent'));
      },
      async heartbeat(lat, lng) {
        const res = await sb.rpc('update_presence', { p_lat: lat, p_lng: lng });
        return unwrap<'ok' | 'outside_campus'>(res);
      },
      async stop() {
        unwrap(await sb.rpc('stop_live'));
      },
      async setTimer(minutes) { return unwrap<string | null>(await sb.rpc('set_live_timer', { p_minutes: minutes })); },
      async setGhost(on) {
        unwrap(await sb.rpc('set_ghost', { p_on: on }));
      },
      async pins(since) {
        const r = unwrap<{ as_of: string; snapshot: boolean; pins: MapPin[]; gone: string[] }>(await sb.rpc('active_pins', { p_since: since ?? null }));
        return { asOf: r.as_of, snapshot: r.snapshot, pins: r.pins ?? [], gone: r.gone ?? [] };
      },
      async activeCount() {
        return Number(unwrap<number>(await sb.rpc('active_count')) ?? 0);
      },
    },

    connections: {
      async list() {
        const res = await sb.from('connections').select(CONNECTION_COLUMNS).order('updated_at', { ascending: false });
        return unwrap<Connection[]>(res) ?? [];
      },
      async send(receiverId) {
        return unwrap<Connection>(await sb.rpc('send_request', { p_receiver: receiverId }));
      },
      async respond(id, accept) {
        return unwrap<Connection>(await sb.rpc('respond_request', { p_id: id, p_accept: accept }));
      },
      async cancel(id) {
        unwrap(await sb.rpc('cancel_request', { p_id: id }));
      },
      async unconnect(id) {
        unwrap(await sb.rpc('unconnect', { p_id: id }));
      },
      async contacts(otherId) {
        return unwrap<SharedContacts>(await sb.rpc('get_connection_contacts', { p_other: otherId })) ?? {};
      },
      subscribe(cb) {
        const ch = sb
          .channel(`connections-${Math.random().toString(36).slice(2)}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'connections' }, () => cb())
          .subscribe();
        return () => { void sb.removeChannel(ch); };
      },
    },

    safety: {
      async myReports(limit = 30) { return unwrap<ReportOutcome[]>(await sb.rpc('my_report_outcomes', { p_limit: limit })) ?? []; },
      async block(id) { unwrap(await sb.rpc('block_user', { p_id: id })); },
      async unblock(id) { unwrap(await sb.rpc('unblock_user', { p_id: id })); },
      async listBlocked() { return unwrap<BlockedUser[]>(await sb.rpc('list_blocked')) ?? []; },
      async report(id, reason, category: ReportCategory = 'other') { unwrap(await sb.rpc('report_user', { p_id: id, p_reason: reason, p_category: category })); },
      async mute(id) { unwrap(await sb.rpc('mute_user', { p_id: id })); },
      async unmute(id) { unwrap(await sb.rpc('unmute_user', { p_id: id })); },
      async listMuted() { return unwrap<MutedUser[]>(await sb.rpc('list_muted')) ?? []; },
    },

    groupChat: {
      async list(scope: GroupScope, id, before) {
        const rows = unwrap<GroupMessage[]>(await sb.rpc('group_list', { p_scope: scope, p_id: id, p_before: before ?? null, p_limit: 50 })) ?? [];
        return [...rows].reverse();
      },
      async send(scope: GroupScope, id, body) { unwrap(await sb.rpc('group_send', { p_scope: scope, p_id: id, p_body: cleanText(body, true) })); },
      async remove(messageId) { unwrap(await sb.rpc('group_delete', { p_message: messageId })); },
      async sendImage(scope: GroupScope, id, photo, caption) {
        const { data: me } = await sb.auth.getUser();
        const uid = me.user?.id;
        if (!uid) throw new ApiError('not_authenticated');
        const path = await uploadChatPhoto(`${scope}/${id}/${uid}`, photo);
        unwrap(await sb.rpc('group_send_image', { p_scope: scope, p_id: id, p_path: path, p_caption: caption ? cleanText(caption, true) : null }));
      },
      async unread() {
        return unwrapOptional<Omit<GroupUnread, 'unread'> & { unread: number | string }>(await sb.rpc('group_unread')).map((r) => ({ ...r, unread: Number(r.unread) }));
      },
      async markRead(scope: GroupScope, id) { unwrap(await sb.rpc('group_mark_read', { p_scope: scope, p_id: id })); },
      async setNotify(scope: GroupScope, id, notify) { unwrap(await sb.rpc('group_set_notify', { p_scope: scope, p_id: id, p_notify: notify })); },
      subscribe(scope: GroupScope, id, cb) {
        const ch = sb.channel(`group-${scope}-${id}-${Math.random().toString(36).slice(2)}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'group_signals', filter: `scope_id=eq.${id}` }, () => cb())
          .subscribe();
        return () => { void sb.removeChannel(ch); };
      },
      async report(messageId, reason) { unwrap(await sb.rpc('group_report', { p_message: messageId, p_reason: cleanText(reason, true).trim() })); },
    },

    vibeResult: {
      async mine() { return unwrapOptional<VibeResult>(await sb.rpc('vibe_result_get', { p_user: null }))[0] ?? null; },
      async of(userId) { return (unwrap<VibeResult[]>(await sb.rpc('vibe_result_get', { p_user: userId })) ?? [])[0] ?? null; },
      async save(top, runnerUp) { unwrap(await sb.rpc('vibe_result_save', { p_top: top, p_runner: runnerUp })); },
    },

    savedFilters: {
      async list() {
        return (unwrap<SavedFilter[]>(await sb.rpc('saved_filter_list')) ?? []).map((r) => ({ ...r, filters: sanitizeFilters(r.filters) }));
      },
      async save(name, filters) { return unwrap<string>(await sb.rpc('saved_filter_save', { p_name: cleanName(name).slice(0, 30), p_filters: sanitizeFilters(filters) })); },
      async remove(id) { unwrap(await sb.rpc('saved_filter_delete', { p_id: id })); },
    },

    media: {
      async url(path) {
        const hit = signedCache.get(path);
        if (hit && hit.exp > Date.now()) return hit.url;
        const { data, error } = await sb.storage.from('chat-media').createSignedUrl(path, 3600);
        if (error || !data) return null;
        signedCache.set(path, { url: data.signedUrl, exp: Date.now() + 50 * 60_000 });
        return data.signedUrl;
      },
    },

    appeals: {
      async mine() { return (unwrap<MyAppeal[]>(await sb.rpc('appeal_mine')) ?? [])[0] ?? null; },
      async submit(message) { unwrap(await sb.rpc('appeal_submit', { p_message: cleanText(message, true).trim() })); },
      async adminList(status) { return unwrap<AdminAppeal[]>(await sb.rpc('admin_appeals', { p_status: status, p_limit: 100 })) ?? []; },
      async adminDecide(id, reverse, note) { unwrap(await sb.rpc('admin_decide_appeal', { p_id: id, p_decision: reverse ? 'reversed' : 'upheld', p_note: note ?? null })); },
    },

    push: {
      async register(token, platform) { unwrap(await sb.rpc('register_device', { p_token: token, p_platform: platform })); },
      async unregister(token) { unwrap(await sb.rpc('unregister_device', { p_token: token })); },
    },

    chat: {
      async list(withId, before) {
        const rows = unwrap<ChatMessage[]>(await sb.rpc('list_messages', { p_with: withId, p_before: before ?? null, p_limit: 50 })) ?? [];
        return [...rows].reverse();
      },
      async send(toId, body) {
        return unwrap<ChatMessage>(await sb.rpc('send_message', { p_to: toId, p_body: cleanText(body, true) }));
      },
      async sendImage(toId, photo, caption) {
        const { data: me } = await sb.auth.getUser();
        const uid = me.user?.id;
        if (!uid) throw new ApiError('not_authenticated');
        const cid = unwrap<string | null>(await sb.rpc('chat_connection_id', { p_with: toId }));
        if (!cid) throw new ApiError('not_connected');
        const path = await uploadChatPhoto(`dm/${cid}/${uid}`, photo);
        return unwrap<ChatMessage>(await sb.rpc('send_image_message', { p_to: toId, p_path: path, p_caption: caption ? cleanText(caption, true) : null }));
      },
      async markRead(withId) { unwrap(await sb.rpc('mark_read', { p_with: withId })); },
      async unreadCounts() {
        const rows = unwrap<{ sender_id: string; n: number }[]>(await sb.rpc('unread_counts')) ?? [];
        return Object.fromEntries(rows.map((r) => [r.sender_id, Number(r.n)]));
      },
      subscribe(cb) {
        const ch = sb
          .channel(`messages-${Math.random().toString(36).slice(2)}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => cb())
          .subscribe();
        return () => { void sb.removeChannel(ch); };
      },
      async react(messageId, reaction) { unwrap(await sb.rpc('react_message', { p_message: messageId, p_reaction: reaction })); },
      async reportMessage(messageId, reason, category: ReportCategory = 'other') { unwrap(await sb.rpc('report_message', { p_message: messageId, p_reason: cleanText(reason, true).trim(), p_category: category })); },
      async reactions(withId) { return unwrap<ChatReaction[]>(await sb.rpc('chat_reactions', { p_other: withId })) ?? []; },
    },

    circles: {
      async list(filters = {}, page = { limit: 30, offset: 0 }) {
        const q = cleanName(filters.query ?? '');
        return inPages(page, 50, async (p_limit, p_offset) =>
          unwrap<Circle[]>(await sb.rpc('circle_list', {
          p_query: q || null, p_topic: filters.topic ?? null, p_mine: !!filters.mine, p_limit, p_offset,
        })) ?? []);
      },
      async get(id) {
        const rows = found<Circle[]>(await sb.rpc('circle_list', { p_id: id, p_limit: 1 })) ?? [];
        return rows[0] ?? null;
      },
      async create(d) {
        return unwrap<string>(await sb.rpc('circle_create', { p_name: cleanName(d.name), p_description: cleanText(d.description, true).trim(), p_topic: d.topic }));
      },
      async join(id) { unwrap(await sb.rpc('circle_join', { p_id: id })); },
      async leave(id) { unwrap(await sb.rpc('circle_leave', { p_id: id })); },
      async update(id, p) {
        unwrap(await sb.rpc('circle_update', {
          p_id: id, p_description: cleanText(p.description, true).trim(), p_topic: p.topic, p_meet_at: p.meet_at, p_meet_note: p.meet_note ? cleanName(p.meet_note) : null,
        }));
      },
      async members(id) { return unwrap<CircleMember[]>(await sb.rpc('circle_members', { p_id: id, p_limit: 100, p_offset: 0 })) ?? []; },
      async removeMember(id, userId, ban = true) { unwrap(await sb.rpc('circle_remove_member', { p_circle: id, p_user: userId, p_ban: ban })); },
      async setRole(id, userId, role) { unwrap(await sb.rpc('circle_set_role', { p_circle: id, p_user: userId, p_role: role })); },
      async report(id, reason) { unwrap(await sb.rpc('circle_report', { p_id: id, p_reason: cleanText(reason, true).trim() })); },
    },

    teamups: {
      async list(filters = {}, page = { limit: 30, offset: 0 }) {
        const q = cleanName(filters.query ?? '');
        return inPages(page, 50, async (p_limit, p_offset) =>
          unwrap<Teamup[]>(await sb.rpc('teamup_list', {
          p_query: q || null, p_kind: filters.kind ?? null, p_mine: !!filters.mine, p_limit, p_offset,
        })) ?? []);
      },
      async get(id) {
        const rows = found<Teamup[]>(await sb.rpc('teamup_list', { p_id: id, p_limit: 1 })) ?? [];
        return rows[0] ?? null;
      },
      async create(d) {
        return unwrap<string>(await sb.rpc('teamup_create', {
          p_kind: d.kind, p_title: cleanName(d.title), p_details: cleanText(d.details, true).trim(), p_subject: cleanName(d.subject), p_slots: d.slots, p_days: d.days,
        }));
      },
      async update(id, p) { unwrap(await sb.rpc('teamup_update', { p_id: id, p_details: cleanText(p.details, true).trim(), p_slots: p.slots })); },
      async close(id, closed = true) { unwrap(await sb.rpc('teamup_close', { p_id: id, p_closed: closed })); },
      async respond(id, note) { unwrap(await sb.rpc('teamup_respond', { p_id: id, p_note: cleanName(note) })); },
      async withdraw(id) { unwrap(await sb.rpc('teamup_withdraw', { p_id: id })); },
      async responses(id) { return unwrap<TeamupResponse[]>(await sb.rpc('teamup_responses', { p_id: id })) ?? []; },
      async decide(id, userId, accept) { unwrap(await sb.rpc('teamup_decide', { p_id: id, p_user: userId, p_accept: accept })); },
      async team(id) { return unwrap<TeamupMember[]>(await sb.rpc('teamup_team', { p_id: id })) ?? []; },
      async report(id, reason) { unwrap(await sb.rpc('teamup_report', { p_id: id, p_reason: cleanText(reason, true).trim() })); },
    },

    events: {
      async list(filters = {}, page = { limit: 30, offset: 0 }) {
        const q = cleanName(filters.query ?? '');
        return inPages(page, 50, async (p_limit, p_offset) =>
          unwrap<CampusEvent[]>(await sb.rpc('event_list', {
          p_query: q || null, p_category: filters.category ?? null, p_scope: filters.scope ?? 'upcoming', p_limit, p_offset,
        })) ?? []);
      },
      async get(id) {
        const rows = found<CampusEvent[]>(await sb.rpc('event_list', { p_id: id, p_limit: 1 })) ?? [];
        return rows[0] ?? null;
      },
      async create(d) {
        return unwrap<string>(await sb.rpc('event_create', {
          p_title: cleanName(d.title), p_category: d.category, p_starts_at: d.starts_at, p_ends_at: d.ends_at, p_venue: cleanName(d.venue),
          p_description: cleanText(d.description, true).trim(), p_capacity: d.capacity,
        }));
      },
      async update(id, p) {
        unwrap(await sb.rpc('event_update', {
          p_id: id, p_description: cleanText(p.description, true).trim(), p_venue: cleanName(p.venue), p_starts_at: p.starts_at, p_ends_at: p.ends_at, p_capacity: p.capacity,
        }));
      },
      async cancel(id, cancelled = true) { unwrap(await sb.rpc('event_cancel', { p_id: id, p_cancelled: cancelled })); },
      async rsvp(id, status) { unwrap(await sb.rpc('event_rsvp', { p_id: id, p_status: status })); },
      async report(id, reason) { unwrap(await sb.rpc('event_report', { p_id: id, p_reason: cleanText(reason, true).trim() })); },
      async waitlistPosition(id) { const n = unwrap<number | null>(await sb.rpc('event_waitlist_position', { p_id: id })); return n == null ? null : Number(n); },
      async checkinCode(id) { return unwrap<string>(await sb.rpc('event_checkin_code', { p_id: id })); },
      async checkin(id, code) { return unwrap<string>(await sb.rpc('event_checkin', { p_id: id, p_code: code.trim().slice(0, 12) })); },
      async stats(id) {
        const r = (unwrap<EventStats[]>(await sb.rpc('event_stats', { p_id: id })) ?? [])[0];
        if (!r) throw new ApiError('not_found');
        return { ...r, going: Number(r.going), interested: Number(r.interested), waitlist: Number(r.waitlist), checked_in: Number(r.checked_in) };
      },
      async setClub(id, circleId) { unwrap(await sb.rpc('event_set_club', { p_event: id, p_circle: circleId })); },
      async clubsOf(ids) {
        if (!ids.length) return {};
        const rows = unwrap<{ event_id: string; circle_id: string; circle_name: string }[]>(await sb.rpc('event_clubs', { p_ids: ids.slice(0, 60) })) ?? [];
        return Object.fromEntries(rows.map((r) => [r.event_id, { id: r.circle_id, name: r.circle_name }]));
      },
    },

    clubs: {
      async official() { return unwrapOptional<OfficialClub>(await sb.rpc('official_clubs')); },
      async events(circleId) { return unwrapOptional<ClubEvent>(await sb.rpc('circle_events', { p_circle: circleId })); },
      async announcements(circleId) { return unwrapOptional<ClubAnnouncement>(await sb.rpc('announce_list', { p_circle: circleId })); },
      async announce(circleId, body, pinned = false) { return unwrap<string>(await sb.rpc('announce_post', { p_circle: circleId, p_body: body, p_pinned: pinned })); },
      async noticeFeed() { return unwrap<ClubNotice[]>(await sb.rpc('announce_feed')) ?? []; },
      async deleteAnnouncement(id) { unwrap(await sb.rpc('announce_delete', { p_id: id })); },
      async setOfficial(circleId, on) { unwrap(await sb.rpc('admin_circle_official', { p_circle: circleId, p_on: on })); },
    },

    boards: {
      async list(filters = {}, page = { limit: 30, offset: 0 }) {
        const q = cleanName(filters.query ?? '');
        return inPages(page, 50, async (p_limit, p_offset) =>
          unwrap<BoardPost[]>(await sb.rpc('board_list', {
          p_kind: filters.kind ?? null, p_query: q || null, p_scope: filters.scope ?? 'all', p_limit, p_offset,
        })) ?? []);
      },
      async get(id) {
        const rows = found<BoardPost[]>(await sb.rpc('board_list', { p_id: id, p_limit: 1 })) ?? [];
        return rows[0] ?? null;
      },
      async create(d) {
        return unwrap<string>(await sb.rpc('board_create', {
          p_kind: d.kind, p_title: cleanName(d.title), p_details: cleanText(d.details, true).trim(), p_place: cleanName(d.place), p_subject: cleanName(d.subject),
          p_when_at: d.when_at, p_days: d.days,
        }));
      },
      async close(id, closed = true) { unwrap(await sb.rpc('board_close', { p_id: id, p_closed: closed })); },
      async report(id, reason) { unwrap(await sb.rpc('board_report', { p_id: id, p_reason: cleanText(reason, true).trim() })); },
      async votes(ids) {
        if (!ids.length) return {};
        const rows = unwrap<{ post_id: string; votes: number | string; mine: boolean }[]>(await sb.rpc('board_votes', { p_ids: ids.slice(0, 60) })) ?? [];
        return Object.fromEntries(rows.map((r) => [r.post_id, { votes: Number(r.votes), mine: r.mine }]));
      },
      async vote(id, on) { unwrap(await sb.rpc('board_vote', { p_post: id, p_on: on })); },
      async photos(ids) {
        if (!ids.length) return {};
        const rows = unwrap<{ post_id: string; image_path: string }[]>(await sb.rpc('board_photos', { p_ids: ids.slice(0, 60) })) ?? [];
        return Object.fromEntries(rows.map((r) => [r.post_id, r.image_path]));
      },
      async setPhoto(id, photo) {
        const me = await uid();
        const path = await uploadChatPhoto(me, photo, 'board-media');
        unwrap(await sb.rpc('board_set_photo', { p_post: id, p_path: path }));
      },
      async removePhoto(id) { unwrap(await sb.rpc('board_remove_photo', { p_post: id })); },
      async photoUrl(path) {
        const key = `board:${path}`;
        const hit = signedCache.get(key);
        if (hit && hit.exp > Date.now()) return hit.url;
        const { data, error } = await sb.storage.from('board-media').createSignedUrl(path, 3600);
        if (error || !data?.signedUrl) return null;
        signedCache.set(key, { url: data.signedUrl, exp: Date.now() + 50 * 60_000 });
        return data.signedUrl;
      },
      async mentorMatches() { return unwrap<MentorMatch[]>(await sb.rpc('board_mentor_matches')) ?? []; },
    },

    study: {
      async rooms() {
        return (unwrap<(Omit<StudyRoom, 'member_count'> & { member_count: number | string })[]>(await sb.rpc('room_list')) ?? []).map((r) => ({ ...r, member_count: Number(r.member_count) }));
      },
      async create(d) { return unwrap<string>(await sb.rpc('room_create', { p_name: cleanText(d.name).trim(), p_subject: cleanText(d.subject).trim(), p_focus: d.focus_min, p_break: d.break_min })); },
      async join(id) { unwrap(await sb.rpc('room_join', { p_id: id })); },
      async leave(id) { unwrap(await sb.rpc('room_leave', { p_id: id })); },
      async close(id) { unwrap(await sb.rpc('room_close', { p_id: id })); },
      async members(id) { return unwrap<StudyRoomMember[]>(await sb.rpc('room_members', { p_id: id })) ?? []; },
    },

    timetable: {
      async get() {
        const j = unwrap<{ share: boolean; slots: TimetableSlot[] }>(await sb.rpc('timetable_get'));
        return { share: !!j?.share, slots: j?.slots ?? [] };
      },
      async save(slots) { unwrap(await sb.rpc('timetable_save', { p_slots: slots })); },
      async setShare(on) { unwrap(await sb.rpc('timetable_set_share', { p_on: on })); },
      async overlap(otherId) {
        return (unwrap<{ day: number; start_min: number; end_min: number }[]>(await sb.rpc('timetable_overlap', { p_other: otherId })) ?? [])
          .map((w) => ({ day: Number(w.day), start: Number(w.start_min), end: Number(w.end_min) }));
      },
    },

    monitor: {
      async report(r) { unwrap(await sb.rpc('report_client_error', { p_kind: r.kind, p_name: r.name, p_message: r.message, p_route: r.route, p_release: r.release, p_components: r.components })); },
      async errors(days = 7) {
        return (unwrap<(Omit<ClientErrorRow, 'total' | 'days_seen'> & { total: number | string; days_seen: number | string })[]>(await sb.rpc('admin_client_errors', { p_days: days })) ?? [])
          .map((e) => ({ ...e, total: Number(e.total), days_seen: Number(e.days_seen) }));
      },
      async insights(days = 14) { return unwrap<Insights>(await sb.rpc('admin_insights', { p_days: days })); },
    },

    feedback: {
      async send(kind, body, page) { unwrap(await sb.rpc('feedback_send', { p_kind: kind, p_body: cleanText(body, true).trim(), p_page: page ?? null })); },
      async adminList(status) { return unwrap<FeedbackNote[]>(await sb.rpc('admin_feedback', { p_status: status })) ?? []; },
      async adminDone(id) { unwrap(await sb.rpc('admin_feedback_done', { p_id: id })); },
    },

    feed: {
      async enabled() {
        // Anything but a clear yes hides the feed, including a database that does not have the switch yet.
        const { data, error } = await sb.rpc('feed_enabled');
        // A database without the switch means off. A network failure is "unknown", not "off".
        if (error && !['PGRST202', '42883'].includes(error.code ?? '')) throw toApiError(error);
        return !error && data === true;
      },
      async list(kind, page = { limit: 30, offset: 0 }) {
        const rows = unwrap<(Omit<FeedPost, 'hearts' | 'counts'> & { hearts: number | string; counts: (number | string)[] | null })[]>(
          await sb.rpc('feed_list', { p_kind: kind ?? null, p_limit: page.limit, p_offset: page.offset })) ?? [];
        return rows.map((r) => ({ ...r, hearts: Number(r.hearts), counts: r.counts ? r.counts.map(Number) : null }));
      },
      async post(d: FeedDraft) {
        return unwrap<string>(await sb.rpc('feed_post', { p_kind: d.kind, p_body: cleanText(d.body, true).trim(), p_options: d.options?.map((o) => cleanText(o).trim()) ?? null, p_mood: d.mood ?? null, p_days: d.days ?? null }));
      },
      async vote(id, option) { unwrap(await sb.rpc('feed_vote', { p_post: id, p_option: option })); },
      async heart(id, on) { unwrap(await sb.rpc('feed_heart', { p_post: id, p_on: on })); },
      async remove(id) { unwrap(await sb.rpc('feed_delete', { p_post: id })); },
      async report(id, reason) { unwrap(await sb.rpc('feed_report', { p_post: id, p_reason: cleanText(reason, true).trim() })); },
      async adminPending() { return unwrap<AdminFeedPending[]>(await sb.rpc('admin_feed_pending', { p_limit: 100 })) ?? []; },
      async adminDecide(id, approve, note) { unwrap(await sb.rpc('admin_feed_decide', { p_post: id, p_approve: approve, p_note: note ?? null })); },
      async adminReports(status) {
        return (unwrap<(Omit<AdminFeedReport, 'distinct_reporters'> & { distinct_reporters: number | string })[]>(await sb.rpc('admin_feed_reports', { p_status: status, p_limit: 200 })) ?? [])
          .map((r) => ({ ...r, distinct_reporters: Number(r.distinct_reporters) }));
      },
      async adminAct(reportId, action, note) { unwrap(await sb.rpc('admin_feed_act', { p_report: reportId, p_action: action, p_note: note ?? null })); },
      async adminReveal(postId, note) { return unwrap<{ author_id: string; author_name: string }>(await sb.rpc('admin_confession_reveal', { p_post: postId, p_note: note })); },
    },

    milestones: {
      async mine() {
        const r = unwrap<Record<string, number | boolean>>(await sb.rpc('my_milestones'));
        return { connections: Number(r.connections), circles: Number(r.circles), hosted: Number(r.hosted), going: Number(r.going), checked_in: Number(r.checked_in),
          vibe_done: !!r.vibe_done, verified: !!r.verified, filled: !!r.filled } as MyMilestones;
      },
    },

    verification: {
      async mine() { return unwrap<MyVerification>(await sb.rpc('my_verification')); },
      async statusOf(ids) {
        const out: Record<string, VerificationLevel> = {};
        const uniq = [...new Set(ids)];
        for (let n = 0; n < uniq.length; n += 100) {
          const rows = unwrap<{ id: string; verification: VerificationLevel }[]>(await sb.rpc('verification_status', { p_ids: uniq.slice(n, n + 100) })) ?? [];
          for (const r of rows) out[r.id] = r.verification;
        }
        return out;
      },
      async setUsn(usn) { unwrap(await sb.rpc('set_usn', { p_usn: normalizeUsn(usn) })); },
      async request(method: VerificationMethod, note = '') { unwrap(await sb.rpc('request_verification', { p_method: method, p_note: cleanText(note, true).trim() })); },
      async startCollegeEmail(email) {
        const { error } = await sb.auth.updateUser({ email: email.trim().toLowerCase() }, { emailRedirectTo: appOrigin() });
        if (error) throw toApiError(error);
      },
      async adminRequests(status) { return unwrap<AdminVerificationRequest[]>(await sb.rpc('admin_verification_requests', { p_status: status, p_limit: 100 })) ?? []; },
      async adminDecide(id, approve, note) { unwrap(await sb.rpc('admin_decide_verification', { p_id: id, p_approve: approve, p_note: note ?? null })); },
      async requestWithId(photo, note = '') {
        const me = await uid();
        const path = await uploadChatPhoto(me, photo, 'verify-media');
        unwrap(await sb.rpc('request_verification_id', { p_note: cleanText(note, true).trim(), p_path: path }));
      },
      async cancelRequest() { unwrap(await sb.rpc('cancel_verification_request')); },
      async adminPhoto(id) {
        const path = unwrap<string | null>(await sb.rpc('admin_verification_photo', { p_id: id }));
        if (!path) return null;
        const { data, error } = await sb.storage.from('verify-media').createSignedUrl(path, 300);
        return error || !data?.signedUrl ? null : data.signedUrl;
      },
      async adminStats(slaHours) { return unwrap<VerificationStats>(await sb.rpc('admin_verification_stats', { p_sla_hours: slaHours })); },
    },

    moderation: {
      async reportPhotos(ids) { return unwrap<{ report_id: string; path: string | null; note: string | null }[]>(await sb.rpc('admin_report_photos', { p_ids: ids })) ?? []; },
      async boardReports(status) { return unwrap<AdminBoardReport[]>(await sb.rpc('admin_board_reports', { p_status: status, p_limit: 200 })) ?? []; },
      async actBoard(reportId: string, action: CircleAction, note?: string) {
        unwrap(await sb.rpc('admin_board_act', { p_report: reportId, p_action: action, p_note: note ?? null }));
      },
      async eventReports(status) { return unwrap<AdminEventReport[]>(await sb.rpc('admin_event_reports', { p_status: status, p_limit: 200 })) ?? []; },
      async actEvent(reportId: string, action: CircleAction, note?: string) {
        unwrap(await sb.rpc('admin_event_act', { p_report: reportId, p_action: action, p_note: note ?? null }));
      },
      async teamupReports(status) { return unwrap<AdminTeamupReport[]>(await sb.rpc('admin_teamup_reports', { p_status: status, p_limit: 200 })) ?? []; },
      async actTeamup(reportId: string, action: CircleAction, note?: string) {
        unwrap(await sb.rpc('admin_teamup_act', { p_report: reportId, p_action: action, p_note: note ?? null }));
      },
      async circleReports(status) { return unwrap<AdminCircleReport[]>(await sb.rpc('admin_circle_reports', { p_status: status, p_limit: 200 })) ?? []; },
      async actCircle(reportId: string, action: CircleAction, note?: string) {
        unwrap(await sb.rpc('admin_circle_act', { p_report: reportId, p_action: action, p_note: note ?? null }));
      },
      async myStatus() { return unwrap<AccountStatus>(await sb.rpc('my_status')) ?? { status: 'active' }; },
      async ackWarning() { unwrap(await sb.rpc('ack_warning')); },
      async amIAdmin() { return unwrap<boolean>(await sb.rpc('am_i_admin')) === true; },
      async reports(status) {
        return unwrap<AdminReport[]>(await sb.rpc('admin_reports', { p_status: status, p_limit: 200 })) ?? [];
      },
      async act(reportId: string, action: AdminAction, opts?: { days?: number; note?: string }) {
        unwrap(await sb.rpc('admin_act', { p_report: reportId, p_action: action, p_days: opts?.days ?? null, p_note: opts?.note ?? null }));
      },
    },
  };
  return api;
}
