import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const A = 'aarav.joshi1@college.edu';
const B = 'ananya.kulkarni2@college.edu';
const C = 'vihaan.menon3@college.edu';
async function as(email: string) { await api.auth.signIn(email, DEMO_PASSWORD); return (await api.auth.getUserId())!; }
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('report a chat message', () => {
  it('quotes the message, blocks self/outsider/dupes, and moderators see it', async () => {
    const bId = await as(B);
    await as(A);
    const req = await api.connections.send(bId);
    await as(B); await api.connections.respond(req.id, true);
    const aId = (await as(A), (await api.auth.getUserId())!);
    const msg = await api.chat.send(bId, 'you   are\nannoying');
    expect(await codeOf(api.chat.reportMessage(msg.id, 'rude', 'harassment'))).toBe('self_request');
    await as(C);
    expect(await codeOf(api.chat.reportMessage(msg.id, 'rude', 'harassment'))).toBe('unavailable');
    await as(B);
    expect(await codeOf(api.chat.reportMessage(msg.id, 'x', 'harassment'))).toBe('invalid_report');
    expect(await codeOf(api.chat.reportMessage(msg.id, 'rude', 'bogus' as never))).toBe('invalid_report');
    await api.chat.reportMessage(msg.id, 'rude', 'harassment');
    expect(await codeOf(api.chat.reportMessage(msg.id, 'again', 'harassment'))).toBe('already_reported');
    await as(DEMO_ADMIN_EMAIL);
    const rows = await api.moderation.reports('open');
    const r = rows.find((x) => x.reported_id === aId)!;
    expect(r.reason).toBe('Message: "you are annoying" - rude');
    expect(r.category).toBe('harassment');
  });
});
