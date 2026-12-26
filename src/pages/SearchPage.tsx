import { deviceLocale } from '../lib/badgeText';
import { CalendarDays, Handshake, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Page } from '../components/layout/Page';
import { Avatar } from '../components/ui/Avatar';
import { EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { TextField } from '../components/ui/Field';
import { useT } from '../hooks/useT';
import { useDebounced } from '../hooks/useAsync';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import type { CampusEvent, Circle, Profile, Teamup } from '../lib/types';

export const SEARCH_MIN = 2;
const PER = 5;
interface Results { people: Profile[]; circles: Circle[]; events: CampusEvent[]; teamups: Teamup[]; error: string | null }

/** One box over people, circles, events and teamups. Each area is its own request; one failing does not hide the rest. */
export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const term = useDebounced(q.trim(), 350);
  const [res, setRes] = useState<Results | null>(null);
  const ready = term.length >= SEARCH_MIN;
  const [attempt, setAttempt] = useState(0);
  const go = useNavigate();
  const { t: tr } = useT();
  const n = (k: 'find.s.min' | 'find.s.members' | 'find.s.year', v: number) => tr(k).replace('{n}', String(v));
  // Enter opens the first result, but only once the results belong to what is typed.
  const openFirst = () => {
    const href = q.trim() === term ? document.querySelector('[data-testid=search-results] a')?.getAttribute('href') : null;
    if (href) go(href);
  };

  useEffect(() => { setParams(term ? { q: term } : {}, { replace: true }); }, [term, setParams]);
  useEffect(() => {
    if (!ready) { setRes(null); return; }
    let live = true;
    const page = { limit: PER, offset: 0 };
    void Promise.allSettled([
      api.profiles.search({ query: term }, page), api.circles.list({ query: term }, page), api.events.list({ query: term }, page), api.teamups.list({ query: term }, page),
    ]).then(([p, c, e, t]) => {
      const bad = [p, c, e, t].find((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (live) setRes({
        error: bad ? friendlyMessage(bad.reason) : null,
        people: p.status === 'fulfilled' ? p.value : [], circles: c.status === 'fulfilled' ? c.value.slice(0, PER) : [],
        events: e.status === 'fulfilled' ? e.value.slice(0, PER) : [], teamups: t.status === 'fulfilled' ? t.value.slice(0, PER) : [],
      });
    });
    return () => { live = false; };
  }, [term, ready, attempt]);

  const total = res ? res.people.length + res.circles.length + res.events.length + res.teamups.length : 0;
  return (
    <Page title={tr('find.s.title')} subtitle={tr('find.s.sub')}>
      <TextField label={tr('find.s.label')} type="search" maxLength={80} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); openFirst(); } }} placeholder={tr('find.s.ph')} autoFocus />
      <div className="mt-4" aria-live="polite">
        {!ready ? <p className="text-[0.9375rem] text-muted">{n('find.s.min', SEARCH_MIN)}</p> :
          res === null ? <Spinner label={tr('find.s.loading')} /> :
          total === 0 && !res.error ? <EmptyState title={tr('find.s.none')}>{tr('find.s.noneHint')}</EmptyState> : (
            <div className="space-y-5" data-testid="search-results">
              <Group title={tr('find.s.people')} icon={<Users className="h-4 w-4" aria-hidden />} show={res.people.length > 0}>
                {res.people.map((p) => (
                  <Row key={p.id} to={`/u/${p.id}`} lead={<Avatar name={p.full_name} id={p.id} url={p.avatar_url} size="sm" />} title={p.full_name} meta={`${p.branch} · ${n('find.s.year', p.year)}`} />
                ))}
              </Group>
              <Group title={tr('find.s.circles')} icon={<Users className="h-4 w-4" aria-hidden />} show={res.circles.length > 0}>
                {res.circles.map((c) => <Row key={c.id} to={`/circles/${c.id}`} title={c.name} meta={c.member_count === 1 ? tr('cd.member1').replace('{n}', '1') : n('find.s.members', c.member_count)} />)}
              </Group>
              <Group title={tr('find.s.events')} icon={<CalendarDays className="h-4 w-4" aria-hidden />} show={res.events.length > 0}>
                {res.events.map((e) => <Row key={e.id} to={`/events/${e.id}`} title={e.title} meta={`${new Date(e.starts_at).toLocaleDateString(deviceLocale(), { day: 'numeric', month: 'short' })} · ${e.venue}`} />)}
              </Group>
              <Group title={tr('find.s.teamups')} icon={<Handshake className="h-4 w-4" aria-hidden />} show={res.teamups.length > 0}>
                {res.teamups.map((t) => <Row key={t.id} to={`/teamups/${t.id}`} title={t.title} meta={t.subject || t.details.slice(0, 50)} />)}
              </Group>
              {res.error && <ErrorState message={res.error} onRetry={() => { setRes(null); setAttempt((a) => a + 1); }} />}
            </div>
          )}
      </div>
    </Page>
  );
}

function Group({ title, icon, show, children }: { title: string; icon: React.ReactNode; show: boolean; children: React.ReactNode }) {
  if (!show) return null;
  return (
    <section aria-label={title}>
      <h2 className="mb-1.5 flex items-center gap-2 px-1 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{icon}{title}</h2>
      <ul className="card divide-y-[0.5px] divide-line">{children}</ul>
    </section>
  );
}

function Row({ to, lead, title, meta }: { to: string; lead?: React.ReactNode; title: string; meta: string }) {
  return (
    <li><Link to={to} className="flex min-h-[48px] items-center gap-3 px-3 py-2">{lead}<span className="min-w-0"><span className="block truncate text-[1rem] font-medium">{title}</span><span className="block truncate text-[0.8125rem] text-muted">{meta}</span></span></Link></li>
  );
}
