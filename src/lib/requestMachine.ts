/**
 * Connection request state machine.
 *
 *   none --send--> pending --accept--> accepted --unconnect--> none
 *                     |  \--decline--> declined --(after cooldown, requester only)--> pending
 *                     \--cancel (sender)--> none
 *
 * One row per unordered pair of people. The SQL RPCs (send_request, respond_request, cancel_request,
 * unconnect) implement the same rules on the server; this module is used for the UI and by the demo backend.
 */
import { DECLINE_COOLDOWN_MS, REQUEST_RATE_LIMIT } from '../config/campus';
import { ApiError } from './errors';
import type { Connection } from './types';

export type Relation =
  | { kind: 'self' }
  | { kind: 'none' }
  | { kind: 'outgoing'; connection: Connection }
  | { kind: 'incoming'; connection: Connection }
  | { kind: 'connected'; connection: Connection }
  | { kind: 'cooldown'; connection: Connection; until: number };

export type RequestAction = 'send' | 'accept' | 'decline' | 'cancel' | 'unconnect';

export function isPair(c: Pick<Connection, 'requester_id' | 'receiver_id'>, a: string, b: string): boolean {
  return (c.requester_id === a && c.receiver_id === b) || (c.requester_id === b && c.receiver_id === a);
}

export function findPair(connections: Connection[], a: string, b: string): Connection | null {
  return connections.find((c) => isPair(c, a, b)) ?? null;
}

export function relationFor(
  me: string,
  other: string,
  connections: Connection[],
  now: number = Date.now(),
  cooldownMs: number = DECLINE_COOLDOWN_MS,
): Relation {
  if (me === other) return { kind: 'self' };
  const c = findPair(connections, me, other);
  if (!c) return { kind: 'none' };
  switch (c.status) {
    case 'accepted':
      return { kind: 'connected', connection: c };
    case 'pending':
      return c.requester_id === me ? { kind: 'outgoing', connection: c } : { kind: 'incoming', connection: c };
    case 'declined': {
      // Only the person whose request was declined is held back; the decliner may send their own.
      if (c.requester_id === me) {
        const until = new Date(c.updated_at).getTime() + cooldownMs;
        if (until > now) return { kind: 'cooldown', connection: c, until };
      }
      return { kind: 'none' };
    }
  }
}

export function allowedActions(rel: Relation): RequestAction[] {
  switch (rel.kind) {
    case 'none': return ['send'];
    case 'outgoing': return ['cancel'];
    case 'incoming': return ['accept', 'decline'];
    case 'connected': return ['unconnect'];
    default: return [];
  }
}

export interface SendContext {
  targetExists: boolean;
  blocked: boolean;
  sentInLastHour: number;
  now: number;
  rateLimit?: number;
  cooldownMs?: number;
}

/** Throws the same error codes as the SQL function public.send_request. */
export function checkSend(me: string, other: string, existing: Connection | null, ctx: SendContext): void {
  if (me === other) throw new ApiError('self_request');
  if (!ctx.targetExists || ctx.blocked) throw new ApiError('unavailable');
  if (existing) {
    if (existing.status === 'accepted') throw new ApiError('already_connected');
    if (existing.status === 'pending') {
      throw new ApiError(existing.requester_id === me ? 'already_pending' : 'incoming_pending');
    }
    const cooldown = ctx.cooldownMs ?? DECLINE_COOLDOWN_MS;
    if (existing.requester_id === me && new Date(existing.updated_at).getTime() + cooldown > ctx.now) {
      throw new ApiError('cooldown');
    }
  }
  if (ctx.sentInLastHour >= (ctx.rateLimit ?? REQUEST_RATE_LIMIT)) throw new ApiError('rate_limited');
}

export function checkRespond(me: string, c: Connection | null): void {
  if (!c || c.receiver_id !== me) throw new ApiError('not_found');
  if (c.status !== 'pending') throw new ApiError('invalid_transition');
}

export function checkCancel(me: string, c: Connection | null): void {
  if (!c || c.requester_id !== me) throw new ApiError('not_found');
  if (c.status !== 'pending') throw new ApiError('invalid_transition');
}

export function checkUnconnect(me: string, c: Connection | null): void {
  if (!c || (c.requester_id !== me && c.receiver_id !== me)) throw new ApiError('not_found');
  if (c.status !== 'accepted') throw new ApiError('invalid_transition');
}
