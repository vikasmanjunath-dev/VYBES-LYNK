import { TOOL_PREFIX } from '../deviceData';

/** Student tools keep their data on this device only, per account. It is the person's own content, not a trace: sign-out keeps it. */
export const toolKey = (uid: string, name: string): string => `${TOOL_PREFIX}${uid}:${name}`;
const NAME = /^[a-z0-9-]{1,40}$/;
const MAX_FILE = 1_000_000;

const plain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Same shape as the fallback: a list stays a list, an object keeps every list it should have. */
function sameShape(v: unknown, f: unknown): boolean {
  if (Array.isArray(f)) return Array.isArray(v);
  if (plain(f)) return plain(v) && Object.entries(f).every(([k, x]) => !(k in v) || !Array.isArray(x) || Array.isArray(v[k]));
  return f === null || typeof v === typeof f;
}

export function loadTool<T>(uid: string, name: string, fallback: T, ok?: (v: unknown) => v is T): T {
  try {
    const raw = localStorage.getItem(toolKey(uid, name));
    if (raw === null) return fallback;
    const v: unknown = JSON.parse(raw);
    if (ok ? !ok(v) : !sameShape(v, fallback)) return fallback;
    return (plain(fallback) && plain(v) ? { ...fallback, ...v } : v) as T;
  } catch { return fallback; }
}

export function saveTool(uid: string, name: string, value: unknown): boolean {
  try { localStorage.setItem(toolKey(uid, name), JSON.stringify(value)); return true; } catch { return false; }
}

function names(uid: string): string[] {
  const p = toolKey(uid, '');
  try { return Object.keys(localStorage).filter((k) => k.startsWith(p)).map((k) => k.slice(p.length)); } catch { return []; }
}

export function eraseTools(uid: string, name?: string): number {
  let n = 0;
  for (const x of names(uid)) if (!name || x === name) try { localStorage.removeItem(toolKey(uid, x)); n++; } catch { /* blocked */ }
  return n;
}

export function exportTools(uid: string): string {
  const data: Record<string, unknown> = {};
  for (const n of names(uid).sort()) try { data[n] = JSON.parse(localStorage.getItem(toolKey(uid, n))!); } catch { /* skip a corrupt entry */ }
  return JSON.stringify({ app: 'vybes-lynk', v: 1, data });
}

/** All or nothing: a bad file, or a full device, changes nothing. */
export function importTools(uid: string, json: string): number {
  const bad = () => new Error('bad_file');
  if (new TextEncoder().encode(json).length > MAX_FILE) throw bad();
  let file: unknown;
  try { file = JSON.parse(json); } catch { throw bad(); }
  if (!plain(file) || file.app !== 'vybes-lynk' || file.v !== 1 || !plain(file.data)) throw bad();
  const entries = Object.entries(file.data);
  if (!entries.every(([n]) => NAME.test(n))) throw bad();
  const before = entries.map(([n]) => [n, localStorage.getItem(toolKey(uid, n))] as const);
  if (entries.every(([n, v]) => saveTool(uid, n, v))) return entries.length;
  for (const [n, old] of before) try { if (old === null) localStorage.removeItem(toolKey(uid, n)); else localStorage.setItem(toolKey(uid, n), old); } catch { /* blocked */ }
  throw bad();
}
