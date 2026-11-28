import { describe, expect, it } from 'vitest';
import { checkCancel, checkRespond, checkSend, checkUnconnect, allowedActions, relationFor, type RequestAction } from './requestMachine';
import type { Connection } from './types';

const ME = 'me', BOB = 'bob';
const NOW = Date.parse('2026-11-10T10:00:00Z');
const row = (p: Partial<Connection>): Connection => ({ id: 'c', requester_id: ME, receiver_id: BOB, status: 'pending', created_at: new Date(NOW).toISOString(), updated_at: new Date(NOW - 48 * 3600_000).toISOString(), ...p });

/** Every relation the UI can be in, with the row (if any) that produces it. */
const STATES: Array<[string, Connection | null]> = [
  ['none', null],
  ['outgoing pending', row({})],
  ['incoming pending', row({ requester_id: BOB, receiver_id: ME })],
  ['connected', row({ status: 'accepted' })],
  ['declined, cooldown over', row({ status: 'declined' })],
  ['declined, in cooldown', row({ status: 'declined', updated_at: new Date(NOW - 3600_000).toISOString() })],
];
const ACTIONS: RequestAction[] = ['send', 'accept', 'decline', 'cancel', 'unconnect'];

function legal(action: RequestAction, c: Connection | null): boolean {
  try {
    if (action === 'send') checkSend(ME, BOB, c, { targetExists: true, blocked: false, sentInLastHour: 0, now: NOW });
    else if (action === 'accept' || action === 'decline') checkRespond(ME, c);
    else if (action === 'cancel') checkCancel(ME, c);
    else checkUnconnect(ME, c);
    return true;
  } catch { return false; }
}

describe('request state machine: every state x action', () => {
  for (const [name, c] of STATES) {
    for (const a of ACTIONS) {
      it(`${name} -> ${a}`, () => {
        const offered = allowedActions(relationFor(ME, BOB, c ? [c] : [], NOW)).includes(a);
        // the UI offers an action only when the server-side guard would accept it
        if (offered) expect(legal(a, c), 'UI offers an action the guard rejects').toBe(true);
        // and the guard never accepts something that is not a legal edge of the state machine
        const edge: Record<string, RequestAction[]> = {
          'none': ['send'], 'outgoing pending': ['cancel'], 'incoming pending': ['accept', 'decline'], 'connected': ['unconnect'],
          'declined, cooldown over': ['send'], 'declined, in cooldown': [],
        };
        expect(legal(a, c)).toBe(edge[name]!.includes(a));
      });
    }
  }
});
