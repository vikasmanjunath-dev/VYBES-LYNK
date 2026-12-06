import { MESSAGE_REACTIONS, type ChatReaction, type MessageReaction } from './types';

export interface ReactionCount { reaction: MessageReaction; glyph: string; label: string; count: number; mine: boolean }

/** Reactions on one message, in the fixed order, with my own marked. */
export function reactionCounts(all: ChatReaction[], messageId: string, me: string): ReactionCount[] {
  const mine = all.find((r) => r.message_id === messageId && r.user_id === me)?.reaction;
  return MESSAGE_REACTIONS
    .map((d) => ({ reaction: d.id, glyph: d.glyph, label: d.label, count: all.filter((r) => r.message_id === messageId && r.reaction === d.id).length, mine: mine === d.id }))
    .filter((c) => c.count > 0);
}

/** Apply my choice locally (pressing the one I already have removes it); same outcome as the server's one-per-person rule. */
export function withMyReaction(all: ChatReaction[], messageId: string, me: string, next: MessageReaction | null): ChatReaction[] {
  const rest = all.filter((r) => !(r.message_id === messageId && r.user_id === me));
  return next ? [...rest, { message_id: messageId, user_id: me, reaction: next }] : rest;
}
export const myReaction = (all: ChatReaction[], messageId: string, me: string): MessageReaction | null =>
  all.find((r) => r.message_id === messageId && r.user_id === me)?.reaction ?? null;
