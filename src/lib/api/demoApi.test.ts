import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const A = 'aarav.joshi1@college.edu';
const B = 'ananya.kulkarni2@college.edu';
const C = 'vihaan.menon3@college.edu';

async function as(email: string) { await api.auth.signIn(email, DEMO_PASSWORD); return (await api.auth.getUserId())!; }
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }

async function connect(from: string, to: string) {
  const a = await as(from);
  const b = await (async () => { const id = await as(to); await as(from); return id; })();
  const c = await api.connections.send(b);
  await as(to);
  await api.connections.respond(c.id, true);
  return { a, b, connId: c.id };
}

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('demo backend: sign-up rules', () => {
  const base = { fullName: 'New Person', email: 'new.person@college.edu', usn: '1DT26CS900', branch: 'CSE', course: 'B.E.', year: 1, age: 19, password: 'Passw0rd!' };
  it('requires accepting the terms', async () => {
    expect(await codeOf(api.auth.signUp({ ...base, acceptedTerms: false }))).toBe('terms_required');
    expect(await codeOf(api.auth.signUp({ ...base, acceptedTerms: true }))).toBe('ok');
  });
});

describe('demo backend: show-age', () => {
  it('hides the public age but keeps the real one private', async () => {
    const me = await as(A);
    await api.profiles.updatePrivate({ show_age: false });
    expect((await api.profiles.getMine())!.age).toBeNull();
    expect((await api.profiles.getPrivate()).age).toBeGreaterThanOrEqual(18);
    await as(B);
    expect((await api.profiles.get(me))!.age).toBeNull();
    const hiddenInRange = (await api.profiles.search({ ageMin: 18, ageMax: 60 }, { limit: 60, offset: 0 })).some((p) => p.id === me);
    expect(hiddenInRange).toBe(false);
  });
});

describe('demo backend: map visibility', () => {
  it('connections-only hides me from strangers but not from connections', async () => {
    const { a, b } = await connect(A, B);
    await as(A);
    await api.presence.recordConsent();
    await api.presence.heartbeat(12.8251, 77.5151);
    await api.profiles.updatePrivate({ visibility: 'connections' });
    await as(C);
    expect((await api.presence.pins()).pins.some((p) => p.id === a)).toBe(false);
    await as(B);
    expect((await api.presence.pins()).pins.some((p) => p.id === a)).toBe(true);
    expect(b).toBeTruthy();
  });
});

describe('demo backend: chat', () => {
  it('only works between accepted connections and is wiped on unconnect', async () => {
    const a = await as(A);
    const b = await (async () => { const id = await as(B); await as(A); return id; })();
    expect(await codeOf(api.chat.send(b, 'hi'))).toBe('not_connected');
    const { connId } = await connect(A, B);
    await as(A);
    await api.chat.send(b, '  hello  ');
    expect(await codeOf(api.chat.send(b, '   '))).toBe('invalid_message');
    expect(await codeOf(api.chat.send(b, 'x'.repeat(1001)))).toBe('invalid_message');
    await as(B);
    expect((await api.chat.list(a)).map((m) => m.body)).toEqual(['hello']);
    expect((await api.chat.unreadCounts())[a]).toBe(1);
    await api.chat.markRead(a);
    expect(await api.chat.unreadCounts()).toEqual({});
    await as(C);
    expect(await api.chat.list(a)).toEqual([]);
    await as(B);
    await api.connections.unconnect(connId);
    expect(await api.chat.list(a)).toEqual([]);
  });
  it('rate limits to 30 messages a minute', async () => {
    const { b } = await connect(A, B);
    await as(A);
    for (let i = 0; i < 30; i++) await api.chat.send(b, `m${i}`);
    expect(await codeOf(api.chat.send(b, 'one too many'))).toBe('rate_limited');
  });
});

describe('demo backend: moderation', () => {
  it('only admins see reports; suspend hides and restricts, restore undoes', async () => {
    const target = await as(B);
    await as(A);
    await api.safety.report(target, 'Spamming everyone');
    expect(await codeOf(api.moderation.reports('open'))).toBe('forbidden');
    expect(await api.moderation.amIAdmin()).toBe(false);

    await as(DEMO_ADMIN_EMAIL);
    expect(await api.moderation.amIAdmin()).toBe(true);
    const [r] = await api.moderation.reports('open');
    expect(r!.reported_id).toBe(target);
    await api.moderation.act(r!.id, 'suspend', { days: 3, note: 'spam' });
    expect(await api.moderation.reports('open')).toHaveLength(0);

    await as(A);
    expect(await api.profiles.get(target)).toBeNull();
    expect((await api.profiles.search({ query: 'Ananya' })).some((p) => p.id === target)).toBe(false);
    expect(await codeOf(api.connections.send(target))).toBe('unavailable');

    await as(B);
    expect((await api.moderation.myStatus()).status).toBe('suspended');
    expect(await codeOf(api.presence.heartbeat(12.8251, 77.5151))).toBe('account_restricted');

    await as(DEMO_ADMIN_EMAIL);
    const [done] = await api.moderation.reports('actioned');
    await api.moderation.act(done!.id, 'restore');
    await as(B);
    expect((await api.moderation.myStatus()).status).toBe('active');
  });
  it('warn shows once and clears on acknowledge; admins cannot be sanctioned', async () => {
    const target = await as(B);
    const admin = await as(DEMO_ADMIN_EMAIL);
    await as(A);
    await api.safety.report(target, 'Rude');
    await api.safety.report(admin, 'Reporting an admin');
    await as(DEMO_ADMIN_EMAIL);
    const open = await api.moderation.reports('open');
    const rude = open.find((r) => r.reported_id === target)!;
    const onAdmin = open.find((r) => r.reported_id === admin)!;
    expect(await codeOf(api.moderation.act(onAdmin.id, 'ban'))).toBe('forbidden');
    await api.moderation.act(rude.id, 'warn', { note: 'Be kind' });
    await as(B);
    expect(await api.moderation.myStatus()).toMatchObject({ status: 'warned', note: 'Be kind' });
    await api.moderation.ackWarning();
    expect((await api.moderation.myStatus()).status).toBe('active');
  });
});

describe('demo backend: right of access', () => {
  it('exports my data without the password and without other people\'s profiles', async () => {
    const { connId } = await connect(A, B);
    await as(A);
    const data = await api.auth.exportMyData() as { profile: Record<string, unknown>; connections: { id: string }[]; exported_at: string };
    expect(data.profile.email).toBe(A);
    expect('password' in data.profile).toBe(false);
    expect(data.connections.map((c) => c.id)).toContain(connId);
    expect(typeof data.exported_at).toBe('string');
  });
});

describe('demo backend: reported chat photos', () => {
  it('shows the moderator the reported photo, even to a student who already reported that person', async () => {
    const { a, b } = await connect(A, B);
    await as(B);
    await api.chat.sendImage(a, new Blob(['x'], { type: 'image/jpeg' }), '');
    await as(A);
    const msg = (await api.chat.list(b)).find((m) => m.image_path)!;
    await api.safety.report(b, 'about the profile');
    await api.chat.reportMessage(msg.id, 'this photo');
    await as(DEMO_ADMIN_EMAIL);
    const mine = (await api.moderation.reports('open')).filter((r) => r.reported_id === b);
    expect(await api.moderation.reportPhotos(mine.map((r) => r.id))).toEqual([{ report_id: mine[0]!.id, path: msg.image_path, note: 'Photo: "📷 Photo" - this photo' }]);
    // 91 days on, the row stays (so the moderator can be told why) but its path does not
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(Date.now() + 91 * 86_400_000);
    expect((await api.moderation.reportPhotos(mine.map((r) => r.id))).map((p) => p.path)).toEqual([null]);
    vi.useRealTimers();
    expect(mine[0]!.reason).toBe('about the profile');
    await as(A);
    expect(await codeOf(api.chat.reportMessage(msg.id, 'once more'))).toBe('already_reported');
  });
});
