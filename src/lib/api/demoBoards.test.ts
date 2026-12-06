import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';
import { emptyBoardStore, pruneBoards, purgeUserFromBoards } from './demoBoards';
import type { BoardDraft } from '../types';

const api = createDemoApi();
const A = 'aarav.joshi1@college.edu';
const B = 'ananya.kulkarni2@college.edu';
const C = 'vihaan.menon3@college.edu';
async function as(email: string) { await api.auth.signIn(email, DEMO_PASSWORD); return (await api.auth.getUserId())!; }
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }
const H = 3600_000;
const post = (title: string, over: Partial<BoardDraft> = {}): BoardDraft => ({ kind: 'lost', title, details: '', place: '', subject: '', when_at: null, days: 7, ...over });
function patchDb(fn: (db: Record<string, any>) => void) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const db = JSON.parse(localStorage.getItem('vl-demo-db-v2') ?? '{}'); fn(db);
  localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
  window.dispatchEvent(new StorageEvent('storage', { key: 'vl-demo-db-v2' }));
}
async function connect(x: string, y: string) {
  const idY = await as(y);
  await as(x);
  const c = await api.connections.send(idY);
  await as(y);
  await api.connections.respond(c.id, true);
}
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('boards: create and browse', () => {
  it('seeds posts, cleans and validates, enforces the open cap and the daily throttle', async () => {
    await as(A);
    expect((await api.boards.list()).length).toBeGreaterThanOrEqual(3);
    const id = await api.boards.create(post('  Blue​   umbrella ', { details: 'Left near\n\nlibrary\u0007', place: ' Library ', days: 10 }));
    const p = (await api.boards.get(id))!;
    expect([p.title, p.place, p.details, p.is_mine, p.status]).toEqual(['Blue umbrella', 'Library', 'Left near\n\nlibrary', true, 'open']);
    expect(new Date(p.expires_at).getTime()).toBeGreaterThan(Date.now() + 9 * 24 * H);
    const bad: [string, Partial<BoardDraft>][] = [
      ['abc', {}], ['Valid title', { kind: 'swap' as never }], ['Valid title', { details: 'd'.repeat(401) }], ['Valid title', { place: 'p'.repeat(41) }],
      ['Valid title', { when_at: new Date(Date.now() + 24 * H).toISOString() }], ['Valid title', { kind: 'ride_need', when_at: new Date(Date.now() - 3 * H).toISOString() }],
      ['Valid title', { kind: 'ride_need', when_at: new Date(Date.now() + 31 * 24 * H).toISOString() }], ['Valid title', { days: 0 }], ['Valid title', { days: 31 }],
      ['Valid title', { kind: 'notes' }], ['Valid title', { kind: 'mentor_ask' }],
    ];
    for (const [t, o] of bad) expect(await codeOf(api.boards.create(post(t, o)))).toBe('invalid_board_post');
    await api.boards.create(post('Second post')); await api.boards.create(post('Third post'));
    expect(await codeOf(api.boards.create(post('Fourth post')))).toBe('board_limit');
    await api.boards.close(id);
    const id4 = await api.boards.create(post('Fourth post'));
    expect(await codeOf(api.boards.close(id, false))).toBe('board_limit');
    await api.boards.close(id4);
    expect(await codeOf(api.boards.create(post('Sixth post')))).toBe('ok');
    expect(await codeOf(api.boards.create(post('Seventh post')))).toBe('rate_limited');
  });
  it('mentor offers need year 3+, notes and mentoring need a subject, rides may carry a time', async () => {
    const id = await as(A);
    patchDb((db) => { db.users.find((u: { id: string }) => u.id === id).year = 2; });
    expect(await codeOf(api.boards.create(post('DSA help for juniors', { kind: 'mentor_offer', subject: 'DSA' })))).toBe('mentor_year');
    expect(await codeOf(api.boards.create(post('Need DSA help', { kind: 'mentor_ask', subject: 'DSA' })))).toBe('ok');
    patchDb((db) => { db.users.find((u: { id: string }) => u.id === id).year = 4; });
    expect(await codeOf(api.boards.create(post('DSA help for juniors', { kind: 'mentor_offer', subject: 'DSA' })))).toBe('ok');
    const r = await api.boards.create(post('Ride to the metro', { kind: 'ride_offer', when_at: new Date(Date.now() + 5 * H).toISOString() }));
    expect((await api.boards.get(r))!.when_at).not.toBeNull();
  });
  it('filters by scope, kind and query; wildcards are literal; others see open posts only', async () => {
    await as(A);
    const all = await api.boards.list();
    expect(all.every((p) => p.status === 'open')).toBe(true);
    expect((await api.boards.list({ kind: 'notes' })).every((p) => p.kind === 'notes')).toBe(true);
    expect(await api.boards.list({ query: 'zzzz-none' })).toHaveLength(0);
    expect((await api.boards.list({ query: 'DBMS' })).length).toBeGreaterThan(0);
    expect(await api.boards.list({ query: '%' })).toHaveLength(0);
    expect(await api.boards.list({ scope: 'mine' })).toHaveLength(0);
    const id = await api.boards.create(post('Black wallet'));
    await api.boards.close(id);
    expect((await api.boards.list({ scope: 'mine' })).map((p) => p.status)).toEqual(['closed']);
    await as(B);
    expect(await api.boards.get(id)).toBeNull();
  });
  it('expired posts vanish for others, show as expired to the author and cannot be reopened', async () => {
    const me = await as(A);
    const id = await api.boards.create(post('Silver pen'));
    patchDb((db) => { db.boardPosts.find((p: { id: string }) => p.id === id).expires_at = new Date(Date.now() - H).toISOString(); });
    expect((await api.boards.get(id))!.status).toBe('expired');
    expect(await codeOf(api.boards.close(id, false))).toBe('unavailable');
    await as(B);
    expect(await api.boards.get(id)).toBeNull();
    expect(me).toBeTruthy();
  });
  it('blocked pairs and sanctioned people cannot see each other; a suspended viewer is refused', async () => {
    const a = await as(A);
    const id = await api.boards.create(post('Green scarf'));
    const b = await as(B);
    expect((await api.boards.get(id))?.id).toBe(id);
    await api.safety.block(a);
    expect(await api.boards.get(id)).toBeNull();
    await api.safety.unblock(a);
    patchDb((db) => { db.sanctions[a] = { status: 'suspended', until: null, note: null }; });
    expect(await api.boards.get(id)).toBeNull();
    patchDb((db) => { db.sanctions[b] = { status: 'suspended', until: null, note: null }; });
    expect(await codeOf(api.boards.list())).toBe('account_restricted');
    expect(await codeOf(api.boards.create(post('Nope post')))).toBe('account_restricted');
  });
});

describe('boards: reports and moderation', () => {
  it('reports validate, dedupe and need a visible post that is not mine; admin hides, restores, dismisses', async () => {
    await as(A);
    const id = await api.boards.create(post('Free iPhone, DM me'));
    expect(await codeOf(api.boards.report(id, 'my own'))).toBe('unavailable');
    await as(B);
    expect(await codeOf(api.boards.report(id, 'x'))).toBe('invalid_report');
    await api.boards.report(id, 'Looks like a scam');
    expect(await codeOf(api.boards.report(id, 'Looks like a scam'))).toBe('already_reported');
    expect(await codeOf(api.moderation.boardReports('open'))).toBe('forbidden');
    await api.auth.signIn(DEMO_ADMIN_EMAIL, DEMO_PASSWORD);
    const [r] = await api.moderation.boardReports('open');
    expect([r!.post_title, r!.distinct_reporters, r!.post_status]).toEqual(['Free iPhone, DM me', 1, 'open']);
    await api.moderation.actBoard(r!.id, 'hide', 'confirmed');
    expect((await api.moderation.boardReports('all'))[0]!.status).toBe('actioned');
    await as(A);
    expect(await api.boards.get(id)).toBeNull();
    expect(await codeOf(api.boards.close(id))).toBe('not_found');
    await api.auth.signIn(DEMO_ADMIN_EMAIL, DEMO_PASSWORD);
    await api.moderation.actBoard(r!.id, 'restore');
    await as(B);
    expect((await api.boards.get(id))?.id).toBe(id);
    await api.auth.signIn(DEMO_ADMIN_EMAIL, DEMO_PASSWORD);
    await api.moderation.actBoard(r!.id, 'dismiss', 'n');
    expect(await codeOf(api.moderation.actBoard('missing', 'hide'))).toBe('not_found');
  });
});

describe('message reactions', () => {
  it('one reaction per person, replace and remove, both people see both, outsiders and blocked pairs are refused', async () => {
    const a = await as(A); const b = await as(B); const cId = await as(C);
    await connect(A, B);
    await as(A);
    const msg = await api.chat.send(b, 'see you at the library');
    expect(await codeOf(api.chat.react(msg.id, 'angry' as never))).toBe('invalid_action');
    await as(B);
    await api.chat.react(msg.id, 'love');
    await api.chat.react(msg.id, 'like');
    expect((await api.chat.reactions(a)).map((r) => r.reaction)).toEqual(['like']);
    await as(A);
    await api.chat.react(msg.id, 'thanks');
    expect((await api.chat.reactions(b)).map((r) => r.reaction).sort()).toEqual(['like', 'thanks']);
    await api.chat.react(msg.id, null);
    expect((await api.chat.reactions(b)).map((r) => r.reaction)).toEqual(['like']);
    await as(C);
    expect(await codeOf(api.chat.react(msg.id, 'like'))).toBe('unavailable');
    expect(await api.chat.reactions(a)).toEqual([]);
    expect(await codeOf(api.chat.react('missing', 'like'))).toBe('unavailable');
    expect(cId).toBeTruthy();
    await as(B);
    await api.safety.block(a);
    expect(await codeOf(api.chat.react(msg.id, 'wow'))).toBe('unavailable');
    expect(await api.chat.reactions(a)).toEqual([]);
  });
  it('throttles at 120 an hour', async () => {
    await as(A); const b = await as(B);
    await connect(A, B);
    await as(A);
    const msg = await api.chat.send(b, 'hello');
    const me = await as(B);
    patchDb((db) => { for (let i = 0; i < 120; i++) db.circleLog.push({ user_id: me, kind: 'react', at: Date.now() }); });
    expect(await codeOf(api.chat.react(msg.id, 'wow'))).toBe('rate_limited');
  });
});

describe('boards: housekeeping', () => {
  it('prunes old posts, resolved reports and orphaned reactions; deletion purges a user', () => {
    const now = Date.now();
    const db = {
      ...emptyBoardStore(), messages: [{ id: 'm1' }],
    } as ReturnType<typeof emptyBoardStore> & { messages: { id: string }[] };
    const base = { details: '', place: '', subject: '', when_at: null, updated_at: new Date(now).toISOString(), created_at: new Date(now).toISOString() };
    db.boardPosts.push(
      { id: 'old', author_id: 'u1', kind: 'lost', title: 'Old', status: 'open', expires_at: new Date(now - 40 * 24 * H).toISOString(), ...base },
      { id: 'closed', author_id: 'u1', kind: 'lost', title: 'Closed', status: 'closed', expires_at: new Date(now + 24 * H).toISOString(), ...base, updated_at: new Date(now - 40 * 24 * H).toISOString() },
      { id: 'live', author_id: 'u2', kind: 'lost', title: 'Live', status: 'open', expires_at: new Date(now + 24 * H).toISOString(), ...base },
    );
    db.boardReports.push(
      { id: 'r1', post_id: 'live', reporter_id: 'u3', reason: 'x', status: 'dismissed', action: null, admin_note: null, created_at: '', resolved_at: new Date(now - 400 * 24 * H).toISOString() },
      { id: 'r2', post_id: 'live', reporter_id: 'u4', reason: 'x', status: 'open', action: null, admin_note: null, created_at: '', resolved_at: null },
    );
    db.messageReactions.push({ message_id: 'm1', user_id: 'u1', reaction: 'like', created_at: '' }, { message_id: 'gone', user_id: 'u1', reaction: 'like', created_at: '' });
    pruneBoards(db, now);
    expect(db.boardPosts.map((p) => p.id)).toEqual(['live']);
    expect(db.boardReports.map((r) => r.id)).toEqual(['r2']);
    expect(db.messageReactions.map((r) => r.message_id)).toEqual(['m1']);
    purgeUserFromBoards(db, 'u2');
    expect(db.boardPosts).toHaveLength(0);
    expect(db.boardReports).toHaveLength(0);
  });
});

describe('boards: upvotes and photos', () => {
  const jpg = () => new Blob(['x'], { type: 'image/jpeg' });
  it('notes can be upvoted by others once each; not by the author; not other kinds', async () => {
    await as(A);
    const n = await api.boards.create(post('Thermo notes', { kind: 'notes', subject: 'Physics' }));
    const l = await api.boards.create(post('Lost keys'));
    expect(await codeOf(api.boards.vote(n, true))).toBe('unavailable');
    await as(B);
    expect(await codeOf(api.boards.vote(l, true))).toBe('unavailable');
    await api.boards.vote(n, true); await api.boards.vote(n, true);
    expect((await api.boards.votes([n, l]))[n]).toEqual({ votes: 1, mine: true });
    expect((await api.boards.votes([l]))[l]).toBeUndefined();
    await as(C); await api.boards.vote(n, true);
    expect((await api.boards.votes([n]))[n]).toEqual({ votes: 2, mine: true });
    await api.boards.vote(n, false);
    expect((await api.boards.votes([n]))[n]).toEqual({ votes: 1, mine: false });
  });
  it('only the author of an open lost/found post can add or remove a photo', async () => {
    await as(A);
    const l = await api.boards.create(post('Lost keys'));
    const n = await api.boards.create(post('Notes', { kind: 'notes', subject: 'Maths' }));
    expect(await codeOf(api.boards.setPhoto(n, jpg()))).toBe('unavailable');
    await api.boards.setPhoto(l, jpg());
    const path = (await api.boards.photos([l]))[l];
    expect(path).toBeTruthy();
    expect(await api.boards.photoUrl(path!)).toBeTruthy();
    await as(B);
    expect(await codeOf(api.boards.setPhoto(l, jpg()))).toBe('unavailable');
    expect((await api.boards.photos([l]))[l]).toBe(path);
    await api.boards.removePhoto(l);
    expect((await api.boards.photos([l]))[l]).toBe(path);
    await as(A);
    await api.boards.removePhoto(l);
    expect((await api.boards.photos([l]))[l]).toBeUndefined();
  });
});
