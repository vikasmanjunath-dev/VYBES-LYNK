/**
 * Demo-mode versions of my_report_outcomes() and mutual_connections() from supabase/migrations/20261118000000_p6_trust.sql.
 */
import type { MutualConnections, ReportOutcome, ReportStatus } from '../types';

interface RepRow { reporter_id: string; status: ReportStatus; action: string | null; created_at: string; resolved_at?: string | null }
export interface TrustDb {
  users: { id: string; full_name: string; avatar_url: string | null }[];
  connections: { requester_id: string; receiver_id: string; status: string }[];
  reports: (RepRow & { reported_id: string })[];
  circleReports: (RepRow & { circle_id: string })[];
  circles: { id: string; name: string }[];
  teamupReports: (RepRow & { teamup_id: string })[];
  teamups: { id: string; title: string }[];
  eventReports: (RepRow & { event_id: string })[];
  events: { id: string; title: string }[];
}

const outcomeOf = (r: RepRow): ReportOutcome['outcome'] => (r.status === 'open' ? 'open' : r.status === 'dismissed' || r.action === 'restore' ? 'no_action' : 'action_taken');

export function reportOutcomes(db: TrustDb, me: string, limit = 30): ReportOutcome[] {
  const rows: ReportOutcome[] = [];
  const add = (kind: ReportOutcome['kind'], r: RepRow, subject: string | undefined) => {
    if (r.reporter_id === me && subject !== undefined) rows.push({ kind, subject, created_at: r.created_at, resolved_at: r.resolved_at ?? null, outcome: outcomeOf(r) });
  };
  for (const r of db.reports) add('person', r, db.users.find((u) => u.id === r.reported_id)?.full_name);
  for (const r of db.circleReports) add('circle', r, db.circles.find((c) => c.id === r.circle_id)?.name);
  for (const r of db.teamupReports) add('teamup', r, db.teamups.find((t) => t.id === r.teamup_id)?.title);
  for (const r of db.eventReports) add('event', r, db.events.find((e) => e.id === r.event_id)?.title);
  rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return rows.slice(0, Math.min(Math.max(limit, 1), 50));
}

export interface TrustEnv {
  isBlockedPair(a: string, b: string): boolean;
  isRestricted(id: string): boolean;
}

export function mutualConnections(db: TrustDb, me: string, other: string, env: TrustEnv): MutualConnections {
  const empty = { total: 0, people: [] };
  if (!other || other === me || env.isBlockedPair(me, other) || env.isRestricted(other)) return empty;
  const friendsOf = (id: string) => new Set(db.connections.filter((c) => c.status === 'accepted' && (c.requester_id === id || c.receiver_id === id)).map((c) => (c.requester_id === id ? c.receiver_id : c.requester_id)));
  const theirs = friendsOf(other);
  const ids = [...friendsOf(me)].filter((u) => theirs.has(u) && u !== me && u !== other && !env.isBlockedPair(me, u) && !env.isBlockedPair(other, u) && !env.isRestricted(u));
  const people = ids
    .map((u) => db.users.find((x) => x.id === u))
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => a.full_name.localeCompare(b.full_name) || a.id.localeCompare(b.id));
  return { total: people.length, people: people.slice(0, 3).map((p) => ({ user_id: p.id, full_name: p.full_name, avatar_url: p.avatar_url })) };
}
