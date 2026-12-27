import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../errors';

// ---- a scriptable stand-in for the supabase-js client (no network) ----------------------------------------------
type Res = { data?: unknown; error?: { message: string } | null };
const state = {
  session: { user: { id: 'u-1' } } as { user: { id: string } } | null,
  rpcQueue: new Map<string, Res>(),
  tableQueue: new Map<string, Res>(),
  rpcCalls: [] as { name: string; args: unknown }[],
  tableCalls: [] as { table: string; op: string; arg?: unknown }[],
  authCalls: [] as { fn: string; arg: unknown }[],
  authError: null as { message: string } | null,
  signUpSession: null as unknown,
  storageList: { data: [] as { name: string }[], error: null as { message: string } | null, throws: false },
  uploadError: null as { message: string } | null,
  removed: [] as string[][],
  uploads: [] as { path: string; opts: unknown }[],
  channels: [] as { name: string; filter?: Record<string, string>; handler?: () => void; removed: boolean }[],
  authListener: null as ((event: string, session: unknown) => void) | null,
  unsubscribed: false,
};

function builder(table: string) {
  const b: Record<string, unknown> = {};
  const chain = (op: string) => (arg?: unknown) => { state.tableCalls.push({ table, op, arg }); return b; };
  for (const op of ['select', 'update', 'eq', 'in', 'order']) b[op] = chain(op);
  const finish = () => Promise.resolve(state.tableQueue.get(table) ?? { data: null, error: null });
  b.maybeSingle = finish;
  b.single = finish;
  b.then = (resolve: (v: unknown) => unknown) => finish().then(resolve);
  return b;
}

const native = vi.hoisted(() => ({ on: false }));
vi.mock('../native', async (actual) => ({ ...(await actual<typeof import('../native')>()), get isNative() { return native.on; } }));
vi.mock('@capacitor/browser', () => ({ Browser: { open: async () => undefined } }));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: state.session } }),
      onAuthStateChange: (cb: (e: string, s: unknown) => void) => {
        state.authListener = cb;
        return { data: { subscription: { unsubscribe: () => { state.unsubscribed = true; } } } };
      },
      signUp: async (arg: unknown) => { state.authCalls.push({ fn: 'signUp', arg }); return { data: { session: state.signUpSession }, error: state.authError }; },
      signInWithPassword: async (arg: unknown) => { state.authCalls.push({ fn: 'signIn', arg }); return { error: state.authError }; },
      signOut: async (arg: unknown) => { state.authCalls.push({ fn: 'signOut', arg }); return { error: null }; },
      resetPasswordForEmail: async (email: string, opts: unknown) => { state.authCalls.push({ fn: 'reset', arg: { email, opts } }); return { error: state.authError }; },
      signInWithOAuth: async (arg: unknown) => { state.authCalls.push({ fn: 'oauth', arg }); return { data: { url: 'https://accounts.example' }, error: state.authError }; },
      setSession: async (arg: unknown) => { state.authCalls.push({ fn: 'setSession', arg }); return { error: state.authError }; },
      exchangeCodeForSession: async (arg: unknown) => { state.authCalls.push({ fn: 'exchange', arg }); return { error: state.authError }; },
      updateUser: async (arg: unknown) => { state.authCalls.push({ fn: 'updateUser', arg }); return { error: state.authError }; },
    },
    rpc: async (name: string, args: unknown) => {
      state.rpcCalls.push({ name, args });
      return state.rpcQueue.get(name) ?? { data: null, error: null };
    },
    from: (table: string) => builder(table),
    storage: {
      from: () => ({
        upload: async (path: string, _f: unknown, opts: unknown) => { state.uploads.push({ path, opts }); return { error: state.uploadError }; },
        list: async () => { if (state.storageList.throws) throw new Error('storage down'); return state.storageList; },
        remove: async (paths: string[]) => { state.removed.push(paths); return { error: null }; },
        getPublicUrl: (p: string) => ({ data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/avatars/${p}` } }),
      }),
    },
    channel: (name: string) => {
      const ch = { name, filter: undefined as Record<string, string> | undefined, handler: undefined as (() => void) | undefined, removed: false };
      state.channels.push(ch);
      const api = {
        on: (_t: string, filter: Record<string, string>, h: () => void) => { ch.filter = filter; ch.handler = h; return api; },
        subscribe: () => api,
      };
      return api;
    },
    removeChannel: async (api: unknown) => { void api; const last = state.channels.find((c) => !c.removed); if (last) last.removed = true; },
  }),
}));

import { createSupabaseApi } from './supabaseApi';

const api = () => createSupabaseApi('https://x.supabase.co', 'anon');
const rpcErr = (name: string, message: string) => state.rpcQueue.set(name, { data: null, error: { message } });

beforeEach(() => {
  state.session = { user: { id: 'u-1' } };
  state.rpcQueue.clear(); state.tableQueue.clear();
  state.rpcCalls = []; state.tableCalls = []; state.authCalls = [];
  state.authError = null; state.signUpSession = null;
  state.storageList = { data: [], error: null, throws: false };
  state.uploadError = null; state.removed = []; state.uploads = []; state.channels = []; state.authListener = null; state.unsubscribed = false;
});

describe('auth', () => {
  const input = { fullName: '  Asha Rao ', email: '  ASHA@College.edu ', usn: ' 1ms21cs001 ', branch: 'CSE', course: 'B.E.', year: 2, age: 20, password: 'pw123456', acceptedTerms: true };

  it('signUp normalises e-mail and USN, sends the metadata the server trigger reads, and reports confirmation needed', async () => {
    const r = await api().auth.signUp(input);
    const call = state.authCalls.find((c) => c.fn === 'signUp')!.arg as { email: string; options: { data: Record<string, unknown>; emailRedirectTo: string } };
    expect(call.email).toBe('asha@college.edu');
    expect(call.options.data).toEqual({ full_name: 'Asha Rao', usn: '1MS21CS001', branch: 'CSE', course: 'B.E.', year: 2, age: 20, accepted_terms: true });
    expect(call.options.emailRedirectTo).toBe(window.location.origin);
    expect(r).toEqual({ needsEmailConfirmation: true });
  });
  it('signUp reports no confirmation needed when a session comes back', async () => {
    state.signUpSession = { access_token: 't' };
    expect(await api().auth.signUp(input)).toEqual({ needsEmailConfirmation: false });
  });
  it("maps GoTrue's masked trigger failure to the generic sign-up error (never reveals ban / roster status)", async () => {
    state.authError = { message: 'Database error saving new user' };
    await expect(api().auth.signUp(input)).rejects.toMatchObject({ code: 'signup_not_allowed', message: 'signup_rejected' });
  });
  it.each([
    ['Invalid login credentials', 'invalid_credentials'],
    ['Email not confirmed', 'email_not_confirmed'],
    ['User already registered', 'email_taken'],
    ['Failed to fetch', 'network'],
  ])('maps auth error "%s" to %s', async (message, code) => {
    state.authError = { message };
    await expect(api().auth.signIn('a@b.c', 'x')).rejects.toMatchObject({ code });
  });
  it('signIn trims and lower-cases the e-mail', async () => {
    await api().auth.signIn('  A@B.C ', 'pw');
    expect(state.authCalls[0]!.arg).toEqual({ email: 'a@b.c', password: 'pw' });
  });
  it('signOut stops sharing first and still signs out when that fails', async () => {
    rpcErr('stop_live', 'network');
    await api().auth.signOut();
    expect(state.rpcCalls[0]!.name).toBe('stop_live');
    expect(state.authCalls.some((c) => c.fn === 'signOut')).toBe(true);
  });
  it('getUserId returns the session user or null', async () => {
    expect(await api().auth.getUserId()).toBe('u-1');
    state.session = null;
    expect(await api().auth.getUserId()).toBeNull();
  });
  it('onChange maps auth events and unsubscribes', () => {
    const events: [string | null, string][] = [];
    const off = api().auth.onChange((id, ev) => events.push([id, ev]));
    state.authListener!('SIGNED_IN', { user: { id: 'u-9' } });
    state.authListener!('SIGNED_OUT', null);
    state.authListener!('PASSWORD_RECOVERY', { user: { id: 'u-9' } });
    state.authListener!('USER_UPDATED', { user: { id: 'u-9' } }); // ignored
    expect(events).toEqual([['u-9', 'SIGNED_IN'], [null, 'SIGNED_OUT'], ['u-9', 'PASSWORD_RECOVERY']]);
    off();
    expect(state.unsubscribed).toBe(true);
  });
  it('password reset points back at /reset-password', async () => {
    await api().auth.requestPasswordReset(' A@B.C ');
    expect(state.authCalls[0]!.arg).toEqual({ email: 'a@b.c', opts: { redirectTo: `${window.location.origin}/reset-password` } });
  });
  it('exportMyData returns the JSON from the RPC', async () => {
    state.rpcQueue.set('export_my_data', { data: { profile: { id: 'u-1' } }, error: null });
    expect(await api().auth.exportMyData()).toEqual({ profile: { id: 'u-1' } });
  });
});

describe('RPC error mapping', () => {
  const cases: [string, (a: ReturnType<typeof api>) => Promise<unknown>, string][] = [
    ['send_request', (a) => a.connections.send('x'), 'rate_limited'],
    ['respond_request', (a) => a.connections.respond('c', true), 'invalid_transition'],
    ['send_message', (a) => a.chat.send('x', 'hi'), 'not_connected'],
    ['update_presence', (a) => a.presence.heartbeat(1, 2), 'consent_required'],
    ['report_user', (a) => a.safety.report('x', 'why'), 'account_restricted'],
    ['admin_reports', (a) => a.moderation.reports('open'), 'forbidden'],
    ['search_people', (a) => a.profiles.search({}), 'account_restricted'],
  ];
  it.each(cases)('%s surfaces ApiError(%s)', async (rpc, call, code) => {
    rpcErr(rpc, code);
    const err = await call(api()).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe(code);
  });
  it('unknown server messages become "unknown" and never leak the raw text as the code', async () => {
    rpcErr('send_request', 'relation "private.x" does not exist');
    await expect(api().connections.send('x')).rejects.toMatchObject({ code: 'unknown' });
  });
  it('fetch failures become "network"', async () => {
    rpcErr('active_pins', 'TypeError: Failed to fetch');
    await expect(api().presence.pins()).rejects.toMatchObject({ code: 'network' });
  });
  it('a missing session fails before any request', async () => {
    state.session = null;
    await expect(api().profiles.getMine()).rejects.toMatchObject({ code: 'not_authenticated' });
    expect(state.tableCalls).toEqual([]);
  });
});

describe('RPC argument shapes', () => {
  it('search_people sends nulls for empty filters and the paging window', async () => {
    state.rpcQueue.set('search_people', { data: [], error: null });
    await api().profiles.search({ query: '  asha ', branch: '', year: 2, interests: [], vibes: ['chill'] }, { limit: 10, offset: 20 });
    expect(state.rpcCalls[0]).toEqual({ name: 'search_people', args: {
      p_query: 'asha', p_branch: null, p_course: null, p_year: 2, p_age_min: null, p_age_max: null, p_interests: null, p_vibes: ['chill'], p_limit: 10, p_offset: 20 } });
  });
  it('heartbeat, ghost, consent and stop use the documented parameters', async () => {
    state.rpcQueue.set('update_presence', { data: 'ok', error: null });
    expect(await api().presence.heartbeat(12.8251, 77.5151)).toBe('ok');
    await api().presence.setGhost(true); await api().presence.recordConsent(); await api().presence.stop();
    expect(state.rpcCalls.map((c) => [c.name, c.args])).toEqual([
      ['update_presence', { p_lat: 12.8251, p_lng: 77.5151 }], ['set_ghost', { p_on: true }], ['record_location_consent', undefined], ['stop_live', undefined]]);
  });
  it('pins sends the cursor (null for a snapshot) and maps the reply; activeCount reads the number', async () => {
    state.rpcQueue.set('active_pins', { data: { as_of: 't1', snapshot: true, pins: [{ id: 'a' }], gone: [] }, error: null });
    expect(await api().presence.pins()).toEqual({ asOf: 't1', snapshot: true, pins: [{ id: 'a' }], gone: [] });
    state.rpcQueue.set('active_pins', { data: { as_of: 't2', snapshot: false, pins: null, gone: null }, error: null });
    expect(await api().presence.pins('t1')).toEqual({ asOf: 't2', snapshot: false, pins: [], gone: [] });
    expect(state.rpcCalls.map((c) => [c.name, c.args])).toEqual([['active_pins', { p_since: null }], ['active_pins', { p_since: 't1' }]]);
    state.rpcQueue.set('active_count', { data: 7, error: null });
    expect(await api().presence.activeCount()).toBe(7);
  });
  it('report sends the category (default other)', async () => {
    await api().safety.report('u2', 'follows me', 'stalking');
    await api().safety.report('u3', 'rude');
    expect(state.rpcCalls.map((c) => c.args)).toEqual([
      { p_id: 'u2', p_reason: 'follows me', p_category: 'stalking' }, { p_id: 'u3', p_reason: 'rude', p_category: 'other' }]);
  });
  it('duplicate open reports get a friendly code', async () => {
    rpcErr('report_user', 'already_reported');
    await expect(api().safety.report('u2', 'again')).rejects.toMatchObject({ code: 'already_reported' });
  });
  it('admin_act fills missing options with nulls', async () => {
    await api().moderation.act('r1', 'ban');
    await api().moderation.act('r2', 'suspend', { days: 3, note: 'spam' });
    expect(state.rpcCalls.map((c) => c.args)).toEqual([
      { p_report: 'r1', p_action: 'ban', p_days: null, p_note: null }, { p_report: 'r2', p_action: 'suspend', p_days: 3, p_note: 'spam' }]);
  });
  it('chat.list returns oldest first and unreadCounts becomes a number map', async () => {
    state.rpcQueue.set('list_messages', { data: [{ id: 'b' }, { id: 'a' }], error: null });
    expect((await api().chat.list('x')).map((m) => (m as { id: string }).id)).toEqual(['a', 'b']);
    state.rpcQueue.set('unread_counts', { data: [{ sender_id: 's1', n: '3' }], error: null });
    expect(await api().chat.unreadCounts()).toEqual({ s1: 3 });
  });
  it('contacts defaults to {} and myStatus defaults to active', async () => {
    expect(await api().connections.contacts('x')).toEqual({});
    expect(await api().moderation.myStatus()).toEqual({ status: 'active' });
  });
  it('profile update only touches the signed-in user row', async () => {
    state.tableQueue.set('profiles', { data: { id: 'u-1', bio: 'x' }, error: null });
    await api().profiles.update({ bio: 'x' });
    expect(state.tableCalls).toContainEqual({ table: 'profiles', op: 'eq', arg: 'id' });
  });
  it('maps a server-side invalid_avatar rejection', async () => {
    state.tableQueue.set('profiles', { data: null, error: { message: 'invalid_avatar' } });
    await expect(api().profiles.update({ avatar_url: 'https://evil.example/x.png' })).rejects.toMatchObject({ code: 'invalid_avatar' });
  });
});

describe('realtime subscriptions', () => {
  it.each([['connections', (a: ReturnType<typeof api>) => a.connections], ['messages', (a: ReturnType<typeof api>) => a.chat]])(
    '%s listens to Postgres changes on its table, calls back, and unsubscribes', (table, pick) => {
      const cb = vi.fn();
      const off = pick(api()).subscribe(cb);
      const ch = state.channels[0]!;
      expect(ch.filter).toEqual({ event: '*', schema: 'public', table });
      ch.handler!();
      expect(cb).toHaveBeenCalledTimes(1);
      off();
      expect(ch.removed).toBe(true);
    });
});

describe('storage', () => {
  const file = (type: string) => new File(['x'], 'a', { type });
  it('uploadAvatar writes into <uid>/, uses the mime type, removes older files and returns the public URL', async () => {
    state.storageList = { data: [{ name: 'avatar-1.jpg' }], error: null, throws: false };
    const url = await api().profiles.uploadAvatar(file('image/png'));
    expect(state.uploads[0]!.path).toMatch(/^u-1\/avatar-\d+\.png$/);
    expect(state.uploads[0]!.opts).toEqual({ contentType: 'image/png', upsert: true });
    expect(state.removed).toEqual([['u-1/avatar-1.jpg']]);
    expect(url).toBe(`https://x.supabase.co/storage/v1/object/public/avatars/${state.uploads[0]!.path}`);
  });
  it('picks the extension from the mime type', async () => {
    await api().profiles.uploadAvatar(file('image/webp'));
    await api().profiles.uploadAvatar(file('image/jpeg'));
    expect(state.uploads.map((u) => u.path.split('.').pop())).toEqual(['webp', 'jpg']);
  });
  it('an upload error is an ApiError and cleans nothing up', async () => {
    state.uploadError = { message: 'The object exceeded the maximum allowed size' };
    await expect(api().profiles.uploadAvatar(file('image/png'))).rejects.toBeInstanceOf(ApiError);
    expect(state.removed).toEqual([]);
  });
  it('keeps the photo the profile still shows: the new one is only saved by the next call, which may fail', async () => {
    state.storageList = { data: [{ name: 'avatar-1.jpg' }, { name: 'avatar-2.jpg' }], error: null, throws: false };
    state.tableQueue.set('profiles', { data: { avatar_url: 'https://x.supabase.co/storage/v1/object/public/avatars/u-1/avatar-2.jpg' }, error: null });
    await api().profiles.uploadAvatar(file('image/jpeg'));
    expect(state.removed).toEqual([['u-1/avatar-1.jpg']]);
    state.tableQueue.clear();
  });
  it('a failing clean-up of old files does not fail the upload', async () => {
    state.storageList.throws = true;
    await expect(api().profiles.uploadAvatar(file('image/jpeg'))).resolves.toContain('/avatars/u-1/');
  });
  it('deleteAccount removes files best-effort, deletes the account on the server, then clears the local session', async () => {
    state.storageList = { data: [{ name: 'a.jpg' }, { name: 'b.jpg' }], error: null, throws: false };
    await api().auth.deleteAccount();
    expect(state.removed).toEqual([['u-1/a.jpg', 'u-1/b.jpg']]);
    expect(state.rpcCalls.map((c) => c.name)).toEqual(['delete_my_account']);
    expect(state.authCalls.find((c) => c.fn === 'signOut')!.arg).toEqual({ scope: 'local' });
  });
  it('deleteAccount still deletes the account when Storage is unreachable (the server queue purges the files)', async () => {
    state.storageList.throws = true;
    await api().auth.deleteAccount();
    expect(state.rpcCalls.map((c) => c.name)).toEqual(['delete_my_account']);
  });
  it('deleteAccount does not sign out locally when the server refuses', async () => {
    rpcErr('delete_my_account', 'forbidden');
    await expect(api().auth.deleteAccount()).rejects.toMatchObject({ code: 'forbidden' });
    expect(state.authCalls.some((c) => c.fn === 'signOut')).toBe(false);
  });
});

describe('circles', () => {
  const calls = () => state.rpcCalls.filter((c) => c.name.startsWith('circle_') || c.name.startsWith('admin_circle'));
  it('list sends a cleaned query, topic, paging and never more than the server asked for', async () => {
    state.rpcQueue.set('circle_list', { data: [{ id: 'c1', name: 'Robotics' }], error: null });
    const rows = await api().circles.list({ query: '  rob\u202eot  ', topic: 'tech', mine: true }, { limit: 20, offset: 40 });
    expect(rows).toHaveLength(1);
    expect(calls()[0]).toEqual({ name: 'circle_list', args: { p_query: 'robot', p_topic: 'tech', p_mine: true, p_limit: 20, p_offset: 40 } });
  });
  it('get asks for one id and returns null when the server returns nothing (hidden, blocked, deleted)', async () => {
    state.rpcQueue.set('circle_list', { data: [], error: null });
    expect(await api().circles.get('c1')).toBeNull();
    expect(calls()[0]!.args).toEqual({ p_id: 'c1', p_limit: 1 });
  });
  it('create cleans text before sending and returns the id', async () => {
    state.rpcQueue.set('circle_create', { data: 'new-id', error: null });
    const id = await api().circles.create({ name: '  Chess\u200b   Club ', description: 'Hi\u0007 there\n', topic: 'social' });
    expect(id).toBe('new-id');
    expect(calls()[0]!.args).toEqual({ p_name: 'Chess Club', p_description: 'Hi there', p_topic: 'social' });
  });
  it('update, members, removeMember (ban by default), setRole, report map to the right RPCs', async () => {
    state.rpcQueue.set('circle_members', { data: [{ user_id: 'u-2' }], error: null });
    await api().circles.update('c1', { description: 'd', topic: 'arts', meet_at: '2027-01-01T10:00:00Z', meet_note: ' Lab  3 ' });
    expect((await api().circles.members('c1'))).toHaveLength(1);
    await api().circles.removeMember('c1', 'u-2');
    await api().circles.setRole('c1', 'u-2', 'mod');
    await api().circles.report('c1', ' spam links ');
    expect(calls().map((c) => c.name)).toEqual(['circle_update', 'circle_members', 'circle_remove_member', 'circle_set_role', 'circle_report']);
    expect(calls()[0]!.args).toMatchObject({ p_meet_note: 'Lab 3', p_meet_at: '2027-01-01T10:00:00Z' });
    expect(calls()[2]!.args).toEqual({ p_circle: 'c1', p_user: 'u-2', p_ban: true });
    expect(calls()[4]!.args).toEqual({ p_id: 'c1', p_reason: 'spam links' });
  });
  it.each(['name_taken', 'circle_full', 'circle_limit', 'circle_banned', 'invalid_circle', 'unavailable', 'forbidden'])('maps the server error %s to a typed ApiError', async (code) => {
    rpcErr('circle_join', code);
    await expect(api().circles.join('c1')).rejects.toMatchObject({ code });
  });
  it('moderation calls', async () => {
    state.rpcQueue.set('admin_circle_reports', { data: [], error: null });
    expect(await api().moderation.circleReports('open')).toEqual([]);
    await api().moderation.actCircle('r1', 'hide', 'spam');
    expect(calls()[1]!.args).toEqual({ p_report: 'r1', p_action: 'hide', p_note: 'spam' });
  });
});

describe('suggestions', () => {
  it('calls suggested_people with the page and returns rows as-is', async () => {
    state.rpcQueue.set('suggested_people', { data: [{ id: 'p1', score: 9 }], error: null });
    const rows = await api().profiles.suggestions({ limit: 6, offset: 0 });
    expect(rows).toHaveLength(1);
    expect(state.rpcCalls.at(-1)).toEqual({ name: 'suggested_people', args: { p_limit: 6, p_offset: 0 } });
  });
  it('defaults the page, tolerates null, and maps server errors', async () => {
    state.rpcQueue.set('suggested_people', { data: null, error: null });
    expect(await api().profiles.suggestions()).toEqual([]);
    expect(state.rpcCalls.at(-1)).toEqual({ name: 'suggested_people', args: { p_limit: 10, p_offset: 0 } });
    state.rpcQueue.set('suggested_people', { data: null, error: { message: 'rate_limited' } });
    await expect(api().profiles.suggestions()).rejects.toMatchObject({ code: 'rate_limited' });
  });
});

describe('teamups', () => {
  const calls = () => state.rpcCalls.filter((c) => c.name.startsWith('teamup_') || c.name.startsWith('admin_teamup'));
  it('list/get/create send cleaned values and paging', async () => {
    state.rpcQueue.set('teamup_list', { data: [{ id: 't1' }], error: null });
    expect(await api().teamups.list({ query: '  gra‮ph ', kind: 'study', mine: true }, { limit: 20, offset: 0 })).toHaveLength(1);
    expect(calls()[0]!.args).toEqual({ p_query: 'graph', p_kind: 'study', p_mine: true, p_limit: 20, p_offset: 0 });
    state.rpcQueue.set('teamup_list', { data: [], error: null });
    expect(await api().teamups.get('t1')).toBeNull();
    state.rpcQueue.set('teamup_create', { data: 'new', error: null });
    expect(await api().teamups.create({ kind: 'project', title: '  Hack  team ', details: 'Hi\u0007\n', subject: ' IoT ', slots: 3, days: 14 })).toBe('new');
    expect(calls().at(-1)!.args).toEqual({ p_kind: 'project', p_title: 'Hack team', p_details: 'Hi', p_subject: 'IoT', p_slots: 3, p_days: 14 });
  });
  it('the other calls map to the right RPCs and arguments', async () => {
    state.rpcQueue.set('teamup_responses', { data: [{ user_id: 'u' }], error: null });
    state.rpcQueue.set('teamup_team', { data: null, error: null });
    await api().teamups.update('t1', { details: ' d ', slots: 2 });
    await api().teamups.close('t1');
    await api().teamups.close('t1', false);
    await api().teamups.respond('t1', ' note  x ');
    await api().teamups.withdraw('t1');
    expect(await api().teamups.responses('t1')).toHaveLength(1);
    await api().teamups.decide('t1', 'u', true);
    expect(await api().teamups.team('t1')).toEqual([]);
    await api().teamups.report('t1', ' spam ');
    await api().moderation.teamupReports('open');
    await api().moderation.actTeamup('r1', 'hide', 'n');
    expect(calls().map((c) => c.name)).toEqual(['teamup_update', 'teamup_close', 'teamup_close', 'teamup_respond', 'teamup_withdraw', 'teamup_responses', 'teamup_decide', 'teamup_team', 'teamup_report', 'admin_teamup_reports', 'admin_teamup_act']);
    expect(calls()[0]!.args).toEqual({ p_id: 't1', p_details: 'd', p_slots: 2 });
    expect(calls()[2]!.args).toEqual({ p_id: 't1', p_closed: false });
    expect(calls()[3]!.args).toEqual({ p_id: 't1', p_note: 'note x' });
    expect(calls()[6]!.args).toEqual({ p_id: 't1', p_user: 'u', p_accept: true });
    expect(calls()[10]!.args).toEqual({ p_report: 'r1', p_action: 'hide', p_note: 'n' });
  });
});

describe('events', () => {
  const calls = () => state.rpcCalls.filter((c) => c.name.startsWith('event_') || c.name.startsWith('admin_event'));
  it('list/get/create send cleaned values and paging', async () => {
    state.rpcQueue.set('event_list', { data: [{ id: 'e1' }], error: null });
    expect(await api().events.list({ query: '  op\u202een ', category: 'cultural', scope: 'going' }, { limit: 20, offset: 0 })).toHaveLength(1);
    expect(calls()[0]!.args).toEqual({ p_query: 'open', p_category: 'cultural', p_scope: 'going', p_limit: 20, p_offset: 0 });
    await api().events.list();
    expect(calls()[1]!.args).toEqual({ p_query: null, p_category: null, p_scope: 'upcoming', p_limit: 30, p_offset: 0 });
    state.rpcQueue.set('event_list', { data: [], error: null });
    expect(await api().events.get('e1')).toBeNull();
    state.rpcQueue.set('event_create', { data: 'new', error: null });
    expect(await api().events.create({ title: '  Open  mic ', category: 'cultural', starts_at: 'S', ends_at: null, venue: ' Hall ', description: 'Hi\u0007\n', capacity: 5 })).toBe('new');
    expect(calls().at(-1)!.args).toEqual({ p_title: 'Open mic', p_category: 'cultural', p_starts_at: 'S', p_ends_at: null, p_venue: 'Hall', p_description: 'Hi', p_capacity: 5 });
  });
  it('the other calls map to the right RPCs and arguments', async () => {
    await api().events.update('e1', { description: ' d ', venue: ' v ', starts_at: 'S', ends_at: 'E', capacity: null });
    await api().events.cancel('e1');
    await api().events.cancel('e1', false);
    await api().events.rsvp('e1', 'going');
    await api().events.rsvp('e1', null);
    await api().events.report('e1', ' spam ');
    await api().moderation.eventReports('open');
    await api().moderation.actEvent('r1', 'hide', 'n');
    expect(calls().map((c) => c.name)).toEqual(['event_update', 'event_cancel', 'event_cancel', 'event_rsvp', 'event_rsvp', 'event_report', 'admin_event_reports', 'admin_event_act']);
    expect(calls()[0]!.args).toEqual({ p_id: 'e1', p_description: 'd', p_venue: 'v', p_starts_at: 'S', p_ends_at: 'E', p_capacity: null });
    expect(calls()[2]!.args).toEqual({ p_id: 'e1', p_cancelled: false });
    expect(calls()[4]!.args).toEqual({ p_id: 'e1', p_status: null });
    expect(calls()[7]!.args).toEqual({ p_report: 'r1', p_action: 'hide', p_note: 'n' });
  });
  it('maps server errors to codes', async () => {
    rpcErr('event_rsvp', 'event_full');
    await expect(api().events.rsvp('e1', 'going')).rejects.toMatchObject({ code: 'event_full' });
    rpcErr('event_create', 'event_limit');
    await expect(api().events.create({ title: 'Valid', category: 'club', starts_at: 'S', ends_at: null, venue: '', description: '', capacity: null })).rejects.toMatchObject({ code: 'event_limit' });
  });
});

describe('boards and reactions (P8)', () => {
  const calls = () => state.rpcCalls.filter((c) => /^(board_|admin_board|react_message|chat_reactions)/.test(c.name));
  it('list/get/create send cleaned values and paging', async () => {
    state.rpcQueue.set('board_list', { data: [{ id: 'b1' }], error: null });
    expect(await api().boards.list({ query: '  um\u202ebrella ', kind: 'lost', scope: 'mine' }, { limit: 20, offset: 0 })).toHaveLength(1);
    expect(calls()[0]!.args).toEqual({ p_kind: 'lost', p_query: 'umbrella', p_scope: 'mine', p_limit: 20, p_offset: 0 });
    await api().boards.list();
    expect(calls()[1]!.args).toEqual({ p_kind: null, p_query: null, p_scope: 'all', p_limit: 30, p_offset: 0 });
    state.rpcQueue.set('board_list', { data: [], error: null });
    expect(await api().boards.get('b1')).toBeNull();
    state.rpcQueue.set('board_create', { data: 'new', error: null });
    expect(await api().boards.create({ kind: 'ride_need', title: '  Ride  home ', details: 'Hi\u0007\n', place: ' Gate ', subject: '', when_at: 'T', days: 3 })).toBe('new');
    expect(calls().at(-1)!.args).toEqual({ p_kind: 'ride_need', p_title: 'Ride home', p_details: 'Hi', p_place: 'Gate', p_subject: '', p_when_at: 'T', p_days: 3 });
  });
  it('the other calls map to the right RPCs and arguments', async () => {
    await api().boards.close('b1');
    await api().boards.close('b1', false);
    await api().boards.report('b1', ' spam ');
    await api().moderation.boardReports('open');
    await api().moderation.actBoard('r1', 'hide', 'n');
    await api().chat.react('m1', 'love');
    await api().chat.react('m1', null);
    await api().chat.reactions('u2');
    expect(calls().map((c) => c.name)).toEqual(['board_close', 'board_close', 'board_report', 'admin_board_reports', 'admin_board_act', 'react_message', 'react_message', 'chat_reactions']);
    expect(calls()[1]!.args).toEqual({ p_id: 'b1', p_closed: false });
    expect(calls()[2]!.args).toEqual({ p_id: 'b1', p_reason: 'spam' });
    expect(calls()[4]!.args).toEqual({ p_report: 'r1', p_action: 'hide', p_note: 'n' });
    expect(calls()[6]!.args).toEqual({ p_message: 'm1', p_reaction: null });
    expect(calls()[7]!.args).toEqual({ p_other: 'u2' });
  });
  it('maps server errors to codes', async () => {
    rpcErr('board_create', 'mentor_year');
    await expect(api().boards.create({ kind: 'mentor_offer', title: 'Valid', details: '', place: '', subject: 'DSA', when_at: null, days: 7 })).rejects.toMatchObject({ code: 'mentor_year' });
    rpcErr('board_create', 'board_limit');
    await expect(api().boards.create({ kind: 'lost', title: 'Valid', details: '', place: '', subject: '', when_at: null, days: 7 })).rejects.toMatchObject({ code: 'board_limit' });
  });
});

describe('trust (P6)', () => {
  it('mutuals maps rows to total + people, and an empty result to zero', async () => {
    state.rpcQueue.set('mutual_connections', { data: [{ user_id: 'u1', full_name: 'Fay F', avatar_url: null, total: 5 }, { user_id: 'u2', full_name: 'Gus G', avatar_url: 'x', total: 5 }], error: null });
    expect(await api().profiles.mutuals('o1')).toEqual({ total: 5, people: [{ user_id: 'u1', full_name: 'Fay F', avatar_url: null }, { user_id: 'u2', full_name: 'Gus G', avatar_url: 'x' }] });
    expect(state.rpcCalls.at(-1)).toEqual({ name: 'mutual_connections', args: { p_other: 'o1' } });
    state.rpcQueue.set('mutual_connections', { data: [], error: null });
    expect(await api().profiles.mutuals('o1')).toEqual({ total: 0, people: [] });
  });
  it('myReports calls my_report_outcomes with the limit', async () => {
    state.rpcQueue.set('my_report_outcomes', { data: [{ kind: 'event', subject: 'E', created_at: 'c', resolved_at: null, outcome: 'open' }], error: null });
    expect(await api().safety.myReports(10)).toHaveLength(1);
    expect(state.rpcCalls.at(-1)).toEqual({ name: 'my_report_outcomes', args: { p_limit: 10 } });
    state.rpcQueue.set('my_report_outcomes', { data: null, error: null });
    expect(await api().safety.myReports()).toEqual([]);
  });
});

describe('the feed switch', () => {
  it('is off when the database says so or has no switch, and unknown when the call fails', async () => {
    state.rpcQueue.set('feed_enabled', { data: false, error: null });
    await expect(api().feed.enabled()).resolves.toBe(false);
    state.rpcQueue.set('feed_enabled', { data: null, error: { message: 'no function', code: 'PGRST202' } as never });
    await expect(api().feed.enabled()).resolves.toBe(false);
    rpcErr('feed_enabled', 'TypeError: Failed to fetch');
    await expect(api().feed.enabled()).rejects.toBeInstanceOf(ApiError);
  });

  it('club lists: a database without the function has none, any other failure is thrown', async () => {
    const lists = [['official_clubs', () => api().clubs.official()], ['circle_events', () => api().clubs.events('c1')], ['announce_list', () => api().clubs.announcements('c1')], ['group_unread', () => api().groupChat.unread()], ['vibe_result_get', () => api().vibeResult.mine().then((v) => (v ? [v] : []))]] as const;
    for (const [rpc, call] of lists) {
      for (const code of ['PGRST202', '42883']) {
        state.rpcQueue.set(rpc, { data: null, error: { message: 'no function', code } as never });
        await expect(call()).resolves.toEqual([]);
      }
      rpcErr(rpc, 'TypeError: Failed to fetch');
      await expect(call()).rejects.toBeInstanceOf(ApiError);
    }
  });
});

describe('Google sign-in return link (Android app)', () => {
  const link = 'com.vybeslynk.app://auth-callback#access_token=a&refresh_token=r';
  const accepted = () => state.authCalls.filter((c) => c.fn === 'setSession' || c.fn === 'exchange').length;
  beforeEach(() => { native.on = true; localStorage.clear(); });
  afterEach(() => { native.on = false; vi.useRealTimers(); });

  it('ignores a link nobody asked for, so a web page cannot sign a student into another account', async () => {
    expect(await api().auth.handleAuthUrl(link)).toBe(false);
    expect(await api().auth.handleAuthUrl('com.vybeslynk.app://auth-callback?code=abc')).toBe(false);
    expect(accepted()).toBe(0);
  });
  it('accepts the answer to a sign-in this app started, once', async () => {
    const a = api();
    await a.auth.signInWithGoogle();
    expect(await a.auth.handleAuthUrl(link)).toBe(true);
    expect(await a.auth.handleAuthUrl(link)).toBe(false);
    expect(accepted()).toBe(1);
  });
  it('stops waiting after ten minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const a = api();
    await a.auth.signInWithGoogle();
    vi.setSystemTime(Date.now() + 10 * 60_000 + 1);
    expect(await a.auth.handleAuthUrl(link)).toBe(false);
    expect(accepted()).toBe(0);
  });
});

describe('a link with a broken id', () => {
  const bad = { error: { message: 'invalid input syntax for type uuid: "abc"', code: '22P02' } };
  it('reads as not found, not as a failure', async () => {
    for (const rpc of ['circle_list', 'teamup_list', 'event_list', 'board_list']) state.rpcQueue.set(rpc, bad);
    state.tableQueue.set('profiles', bad);
    for (const part of [api().circles, api().teamups, api().events, api().boards, api().profiles]) expect(await part.get('abc')).toBeNull();
  });
});
