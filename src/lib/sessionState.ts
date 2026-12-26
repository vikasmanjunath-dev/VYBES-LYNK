/** Per-tab state that survives navigating away and back (drafts, Find filters). Cleared when the tab closes or the person logs out. */
const PREFIX = 'vl-ss:';

export function readSession<T>(key: string, fallback: T, valid: (v: unknown) => v is T): T {
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    const v: unknown = JSON.parse(raw);
    return valid(v) ? v : fallback;
  } catch { return fallback; }
}

/** `isEmpty` values are removed instead of stored, so an empty draft leaves nothing behind. */
export function writeSession<T>(key: string, value: T, isEmpty: (v: T) => boolean): void {
  try {
    if (isEmpty(value)) sessionStorage.removeItem(PREFIX + key);
    else sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch { /* storage unavailable or full: the state just does not survive */ }
}

const OWNER = 'vl-ss-owner'; // outside PREFIX, so clearing the state keeps the owner

/** Call as soon as the signed-in person is known: state left by someone else (expired session, sign-out elsewhere) is dropped. */
export function claimSession(userId: string): void {
  try {
    const owner = sessionStorage.getItem(OWNER);
    if (owner !== null && owner !== userId) clearSession();
    sessionStorage.setItem(OWNER, userId);
  } catch { /* ignore */ }
}

export function clearSession(): void {
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith(PREFIX)) sessionStorage.removeItem(k);
  } catch { /* ignore */ }
}

/** What stays in a box after `sent` went out: anything typed while it was on its way is kept. */
export const clearSent = (current: string, sent: string): string => (current.startsWith(sent) ? current.slice(sent.length).trimStart() : current);
