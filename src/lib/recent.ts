/** Device-local "recent searches" for Find. Names only (a USN is never stored), newest first, at most 5, per signed-in user. */
export const MAX_RECENT = 5;
const USN_LIKE = /^\d[a-z]{2}\d{2}[a-z]{2,3}\d{3}$/i;
const key = (userId: string) => `vl-recent:${userId}`;

export function parseRecent(raw: string | null): string[] {
  try {
    const v: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length >= 2 && x.length <= 40).slice(0, MAX_RECENT) : [];
  } catch { return []; }
}

/** The list with `q` put first (or unchanged if `q` is too short, too long or looks like a USN). */
export function addRecent(list: string[], q: string): string[] {
  const t = q.trim().replace(/\s+/g, ' ');
  if (t.length < 2 || t.length > 40 || USN_LIKE.test(t.replace(/\s/g, ''))) return list;
  return [t, ...list.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, MAX_RECENT);
}

export function loadRecent(userId: string): string[] {
  try { return parseRecent(localStorage.getItem(key(userId))); } catch { return []; }
}
export function saveRecent(userId: string, list: string[]): void {
  try { if (list.length) localStorage.setItem(key(userId), JSON.stringify(list)); else localStorage.removeItem(key(userId)); } catch { /* storage unavailable: nothing is remembered */ }
}
