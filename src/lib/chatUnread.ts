import type { ChatMessage } from './types';

/** Where the "New messages" line goes: the oldest message from the other person that I had not read when I opened the chat. */
export function firstUnreadId(rows: Pick<ChatMessage, 'id' | 'sender_id' | 'read_at'>[], otherId: string): string | null {
  return rows.find((m) => m.sender_id === otherId && !m.read_at)?.id ?? null;
}

/** Group chats keep no per-message read mark, only a count: the line goes above the `count`-th newest message from someone else. */
export function firstUnreadInGroup(rows: { id: string; mine: boolean }[], count: number): string | null {
  if (count <= 0) return null;
  const theirs = rows.filter((m) => !m.mine);
  return theirs[Math.max(0, theirs.length - count)]?.id ?? null;
}

/** How many messages from other people came after `seenId`, the newest message when you were last at the bottom. */
export function countNewAfter(rows: { id: string; theirs: boolean }[], seenId: string | null): number {
  const i = rows.findIndex((m) => m.id === seenId);
  return i < 0 ? 0 : rows.slice(i + 1).filter((m) => m.theirs).length;
}
