import { api } from './api';
import type { VerificationLevel } from './types';

/** Batches "who is verified?" lookups made in the same tick into one request and keeps answers for a few minutes. */
const TTL_MS = 5 * 60_000;
const cache = new Map<string, { level: VerificationLevel; at: number }>();
const waiting = new Map<string, Array<(l: VerificationLevel | null) => void>>();
let timer: ReturnType<typeof setTimeout> | null = null;

async function flush() {
  timer = null;
  const batch = [...waiting.entries()];
  waiting.clear();
  let found: Record<string, VerificationLevel> = {};
  try { found = await api.verification.statusOf(batch.map(([id]) => id)); } catch { /* show nothing rather than a wrong mark */ }
  const now = Date.now();
  for (const [id, cbs] of batch) {
    const level = found[id] ?? null;
    if (level) cache.set(id, { level, at: now });
    cbs.forEach((cb) => cb(level));
  }
}

export function cachedLevel(id: string): VerificationLevel | null {
  const hit = cache.get(id);
  return hit && Date.now() - hit.at < TTL_MS ? hit.level : null;
}

export function lookupLevel(id: string): Promise<VerificationLevel | null> {
  const hit = cachedLevel(id);
  if (hit) return Promise.resolve(hit);
  return new Promise((resolve) => {
    const list = waiting.get(id) ?? [];
    list.push(resolve);
    waiting.set(id, list);
    if (!timer) timer = setTimeout(() => { void flush(); }, 30);
  });
}

/** Call after the signed-in person's own level may have changed (verified, signed out, ...). */
export function forgetLevels() { cache.clear(); }
