import { CalendarClock } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { recordOnce } from '../lib/activity';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { startingSoon, startsInText } from '../lib/events';

/** Dashboard card for events I am going to that start within 3 hours or are on now. In-app only, nothing is sent; hidden when empty. */
export function EventsSoon() {
  const { t } = useT();
  const q = useLiveQuery(() => api.events.list({ scope: 'going' }, { limit: 20, offset: 0 }), [], { poll: { activeMs: 60_000, idleMs: 300_000, idleAfterMs: 120_000 } });
  const { userId } = useAuth();
  useEffect(() => {
    if (userId && q.data) recordOnce(userId, startingSoon(q.data).map((e) => ({ id: `reminder:${e.id}:${e.starts_at}`, kind: 'reminder' as const, person_id: e.id, name: e.title })));
  }, [userId, q.data]);
  const soon = startingSoon(q.data ?? []);
  if (soon.length === 0) return null;
  return (
    <section aria-labelledby="soon-heading" className="card mt-4 space-y-2 p-4">
      <div className="flex items-center justify-between gap-2">
      <h2 id="soon-heading" className="flex items-center gap-2 text-[1.0625rem] font-semibold"><CalendarClock className="h-5 w-5 text-accent" aria-hidden />{t('dash.soon')}</h2>
        <Link to="/calendar" className="inline-flex min-h-11 items-center text-[0.875rem] font-semibold text-accent">{t('cal.title')}</Link>
      </div>
      <ul className="divide-y divide-line">
        {soon.slice(0, 3).map((e) => (
          <li key={e.id}>
            <Link to={`/events/${e.id}`} className="flex min-h-[44px] items-center justify-between gap-3 py-2">
              <span className="min-w-0"><span className="block truncate text-[0.9375rem] font-semibold">{e.title}</span><span className="block truncate text-[0.8125rem] text-muted">{e.venue}</span></span>
              <span className="shrink-0 text-[0.8125rem] font-semibold text-accent">{startsInText(e.starts_at, e.phase, Date.now(), { live: t('soon.live'), now: t('soon.now'), min: t('soon.min'), h: t('soon.h'), hm: t('soon.hm') })}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
