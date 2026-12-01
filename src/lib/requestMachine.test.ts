import { describe, expect, it } from 'vitest';
import { ApiError } from './errors';
import {
  allowedActions, checkCancel, checkRespond, checkSend, checkUnconnect, findPair, relationFor,
  type SendContext,
} from './requestMachine';
import type { Connection } from './types';

const ME = 'me';
const BOB = 'bob';
const NOW = Date.parse('2026-11-10T10:00:00Z');
const H = 3600_000;

function conn(p: Partial<Connection> = {}): Connection {
  return {
    id: 'c1', requester_id: ME, receiver_id: BOB, status: 'pending',
    created_at: new Date(NOW - H).toISOString(), updated_at: new Date(NOW - H).toISOString(), ...p,
  };
}
const ctx = (p: Partial<SendContext> = {}): SendContext => ({
  targetExists: true, blocked: false, sentInLastHour: 0, now: NOW, ...p,
});
const code = (fn: () => void) => {
  try { fn(); } catch (e) { return (e as ApiError).code; }
  return 'no-error';
};

describe('relationFor', () => {
  it('is "self" for my own id and "none" with no row', () => {
    expect(relationFor(ME, ME, [], NOW).kind).toBe('self');
    expect(relationFor(ME, BOB, [], NOW).kind).toBe('none');
  });
  it('distinguishes outgoing and incoming pending requests', () => {
    expect(relationFor(ME, BOB, [conn()], NOW).kind).toBe('outgoing');
    expect(relationFor(ME, BOB, [conn({ requester_id: BOB, receiver_id: ME })], NOW).kind).toBe('incoming');
  });
  it('finds the row regardless of who sent it', () => {
    expect(findPair([conn()], BOB, ME)).not.toBeNull();
    expect(findPair([conn()], ME, 'zed')).toBeNull();
  });
  it('is "connected" once accepted', () => {
    expect(relationFor(ME, BOB, [conn({ status: 'accepted' })], NOW).kind).toBe('connected');
  });
  it('holds the declined requester in cooldown, then frees them', () => {
    const declined = conn({ status: 'declined', updated_at: new Date(NOW - 2 * H).toISOString() });
    expect(relationFor(ME, BOB, [declined], NOW).kind).toBe('cooldown');
    expect(relationFor(ME, BOB, [declined], NOW + 25 * H).kind).toBe('none');
  });
  it('never puts the DECLINER in cooldown', () => {
    const declinedByMe = conn({ requester_id: BOB, receiver_id: ME, status: 'declined', updated_at: new Date(NOW - H).toISOString() });
    expect(relationFor(ME, BOB, [declinedByMe], NOW).kind).toBe('none');
  });
});

describe('allowedActions (what the UI may offer)', () => {
  it('maps each relation to its legal actions', () => {
    expect(allowedActions({ kind: 'none' })).toEqual(['send']);
    expect(allowedActions({ kind: 'outgoing', connection: conn() })).toEqual(['cancel']);
    expect(allowedActions({ kind: 'incoming', connection: conn() })).toEqual(['accept', 'decline']);
    expect(allowedActions({ kind: 'connected', connection: conn({ status: 'accepted' }) })).toEqual(['unconnect']);
    expect(allowedActions({ kind: 'self' })).toEqual([]);
    expect(allowedActions({ kind: 'cooldown', connection: conn(), until: NOW })).toEqual([]);
  });
});

describe('checkSend', () => {
  it('allows a first request', () => expect(code(() => checkSend(ME, BOB, null, ctx()))).toBe('no-error'));
  it('rejects self-requests', () => expect(code(() => checkSend(ME, ME, null, ctx()))).toBe('self_request'));
  it('rejects unknown or blocked targets with the same code (no leaking who blocked whom)', () => {
    expect(code(() => checkSend(ME, BOB, null, ctx({ targetExists: false })))).toBe('unavailable');
    expect(code(() => checkSend(ME, BOB, null, ctx({ blocked: true })))).toBe('unavailable');
  });
  it('rejects duplicates while pending', () => {
    expect(code(() => checkSend(ME, BOB, conn(), ctx()))).toBe('already_pending');
  });
  it('tells me to accept when they already asked me', () => {
    expect(code(() => checkSend(ME, BOB, conn({ requester_id: BOB, receiver_id: ME }), ctx()))).toBe('incoming_pending');
  });
  it('rejects when already connected', () => {
    expect(code(() => checkSend(ME, BOB, conn({ status: 'accepted' }), ctx()))).toBe('already_connected');
  });
  it('enforces the decline cooldown for the original requester only', () => {
    const declined = conn({ status: 'declined', updated_at: new Date(NOW - H).toISOString() });
    expect(code(() => checkSend(ME, BOB, declined, ctx()))).toBe('cooldown');
    expect(code(() => checkSend(ME, BOB, declined, ctx({ now: NOW + 24 * H + 1 })))).toBe('no-error');
    // BOB (the decliner) may send straight away
    expect(code(() => checkSend(BOB, ME, declined, ctx()))).toBe('no-error');
  });
  it('rate-limits at 20 per hour', () => {
    expect(code(() => checkSend(ME, BOB, null, ctx({ sentInLastHour: 19 })))).toBe('no-error');
    expect(code(() => checkSend(ME, BOB, null, ctx({ sentInLastHour: 20 })))).toBe('rate_limited');
    expect(code(() => checkSend(ME, BOB, null, ctx({ sentInLastHour: 3, rateLimit: 3 })))).toBe('rate_limited');
  });
});

describe('respond / cancel / unconnect guards', () => {
  it('only the receiver can accept or decline, and only while pending', () => {
    expect(code(() => checkRespond(BOB, conn()))).toBe('no-error');
    expect(code(() => checkRespond(ME, conn()))).toBe('not_found');
    expect(code(() => checkRespond(BOB, null))).toBe('not_found');
    expect(code(() => checkRespond(BOB, conn({ status: 'accepted' })))).toBe('invalid_transition');
    expect(code(() => checkRespond(BOB, conn({ status: 'declined' })))).toBe('invalid_transition');
  });
  it('only the sender can cancel, and only while pending', () => {
    expect(code(() => checkCancel(ME, conn()))).toBe('no-error');
    expect(code(() => checkCancel(BOB, conn()))).toBe('not_found');
    expect(code(() => checkCancel(ME, conn({ status: 'accepted' })))).toBe('invalid_transition');
  });
  it('either side can unconnect, but only an accepted connection', () => {
    const accepted = conn({ status: 'accepted' });
    expect(code(() => checkUnconnect(ME, accepted))).toBe('no-error');
    expect(code(() => checkUnconnect(BOB, accepted))).toBe('no-error');
    expect(code(() => checkUnconnect('zed', accepted))).toBe('not_found');
    expect(code(() => checkUnconnect(ME, conn()))).toBe('invalid_transition');
  });
});
