import { ApiError } from '../errors';
import { scrubText } from '../errorReport';
import type { ClientErrorRow, Insights, InsightsDay } from '../types';

/** Error monitoring and insights in demo mode (rules mirror supabase/migrations/20261209000000_monitoring.sql). No user id is ever stored. */
interface Row extends ClientErrorRow { day: string }
interface State { rows: Row[]; log: { user_id: string; at: number }[] }
const KEY = 'vl-demo-monitor';
const H = 3_600_000, D = 24 * H;
const load = (): State => { try { const o = JSON.parse(localStorage.getItem(KEY) ?? '') as State; if (Array.isArray(o.rows)) return o; } catch { /* empty */ } return { rows: [], log: [] }; };
const save = (s: State) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* quota */ } };
export function resetMonitor(): void { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
/** The campus calendar day (IST, no daylight saving), whatever zone the device is in. */
const dayOf = (t: number) => new Date(t + 5.5 * H).toISOString().slice(0, 10);

export function report(meId: string, r: Omit<ClientErrorRow, 'fingerprint' | 'total' | 'days_seen' | 'first_seen' | 'last_seen'>): void {
  if (!['render', 'error', 'unhandledrejection'].includes(r.kind)) throw new ApiError('invalid_request');
  const s = load(); const now = Date.now();
  s.log = s.log.filter((l) => now - l.at < H);
  if (s.log.filter((l) => l.user_id === meId).length >= 20) throw new ApiError('rate_limited');
  s.log.push({ user_id: meId, at: now });
  const name = scrubText(r.name).slice(0, 40), message = scrubText(r.message).slice(0, 160);
  const route = scrubText(String(r.route).replace(/\?.*$/, '')).slice(0, 60), release = scrubText(r.release).slice(0, 30);
  const fingerprint = `${r.kind}|${name}|${message}|${route}`, day = dayOf(now);
  const hit = s.rows.find((x) => x.day === day && x.fingerprint === fingerprint);
  if (hit) { hit.total++; hit.last_seen = new Date(now).toISOString(); hit.release = release; }
  else if (s.rows.filter((x) => x.day === day).length < 300) {
    s.rows.push({ day, fingerprint, kind: r.kind, name, message, route, release, components: (r.components ?? []).slice(0, 8).map((c) => scrubText(c).slice(0, 40)), total: 1, days_seen: 1, first_seen: new Date(now).toISOString(), last_seen: new Date(now).toISOString() });
  }
  s.rows = s.rows.filter((x) => x.day > dayOf(now - 30 * D));
  save(s);
}

export function errors(days = 7): ClientErrorRow[] {
  const s = load(); const d = Math.min(Math.max(days, 1), 30); const since = dayOf(Date.now() - (d - 1) * D);
  const by = new Map<string, Row[]>();
  for (const r of s.rows.filter((x) => x.day >= since)) by.set(r.fingerprint, [...(by.get(r.fingerprint) ?? []), r]);
  return [...by.values()].map((rs) => {
    const last = [...rs].sort((a, b) => b.last_seen.localeCompare(a.last_seen))[0]!;
    return { fingerprint: last.fingerprint, kind: last.kind, name: last.name, message: last.message, route: last.route, release: last.release, components: last.components,
      total: rs.reduce((n, x) => n + x.total, 0), days_seen: rs.length, first_seen: rs.map((x) => x.first_seen).sort()[0]!, last_seen: last.last_seen };
  }).sort((a, b) => b.total - a.total || b.last_seen.localeCompare(a.last_seen)).slice(0, 50);
}

/** `src` holds only timestamps and statuses, never who. */
export interface InsightSource { signups: string[]; connections: string[]; messages: string[]; posts: string[]; reports: string[]; students: number; verified: number; acceptedConnections: number; openReports: number }
export function insights(src: InsightSource, days = 14): Insights {
  const n = Math.min(Math.max(days, 1), 60); const s = load();
  const list: InsightsDay[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const day = dayOf(Date.now() - i * D);
    const c = (xs: string[]) => xs.filter((t) => dayOf(Date.parse(t)) === day).length;
    list.push({ day, signups: c(src.signups), connections: c(src.connections), messages: c(src.messages), posts: c(src.posts), reports: c(src.reports),
      errors: s.rows.filter((x) => x.day === day).reduce((k, x) => k + x.total, 0) });
  }
  const today = dayOf(Date.now());
  return { days: list, totals: { students: src.students, verified: src.verified, connections: src.acceptedConnections, open_reports: src.openReports, errors_today: s.rows.filter((x) => x.day === today).reduce((k, x) => k + x.total, 0) } };
}
