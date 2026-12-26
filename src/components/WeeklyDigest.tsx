import { CalendarDays, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocial } from '../context/SocialContext';
import { useAsync } from '../hooks/useAsync';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { buildDigest, digestSeen, markDigestSeen } from '../lib/digest';
import { ErrorState } from './ui/Feedback';

/** "Your week": one in-app card per week with what is waiting or coming up. No email, no push; dismiss it and it stays away until next Monday. */
export function WeeklyDigest() {
  const { userId } = useAuth();
  const social = useSocial();
  const { t } = useT();
  const [hidden, setHidden] = useState(() => (userId ? digestSeen(userId) : true));
  const extra = useAsync(async () => {
    if (!userId || hidden) return null;
    const [events, mine] = await Promise.all([
      api.events.list({ scope: 'going' }, { limit: 20, offset: 0 }),
      api.teamups.list({ mine: true }, { limit: 50, offset: 0 }),
    ]);
    return { events, pendingAnswers: mine.filter((t) => t.is_mine).reduce((n, t) => n + (t.pending_count ?? 0), 0) };
  }, [userId, hidden]);

  if (!userId || hidden || social.loading || (!extra.data && !extra.error)) return null;
  // With a failed load, empty inputs add no line; the error below says the week is incomplete.
  const items = buildDigest({ now: Date.now(), me: userId, connections: social.connections, unread: social.unread, ...(extra.data ?? { events: [], pendingAnswers: 0 }) }, t);
  if (items.length === 0 && !extra.error) return null;

  return (
    <section aria-label={t('wd.title')} className="card mt-3 p-4" data-testid="weekly-digest">
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[1.0625rem] font-semibold"><CalendarDays className="h-5 w-5 text-accent" aria-hidden /> {t('wd.title')}</h2>
        <button type="button" aria-label={t('wd.dismiss')} onClick={() => { markDigestSeen(userId); setHidden(true); }}
          className="-mr-2 -mt-2 grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-[rgb(var(--fill)/0.14)]"><X className="h-4 w-4" aria-hidden /></button>
      </div>
      <ul className="mt-1 text-[0.9375rem]">
        {items.map((it) => (
          <li key={it.id}>
            {it.to?.startsWith('/') ? <Link to={it.to} className="flex min-h-11 items-center font-medium hover:text-accent">{it.text}</Link>
              : it.to ? <a href={it.to} className="flex min-h-11 items-center font-medium hover:text-accent">{it.text}</a>
              : <span className="flex min-h-9 items-center">{it.text}</span>}
          </li>
        ))}
      </ul>
      {extra.error && <ErrorState message={extra.error} onRetry={extra.reload} />}
    </section>
  );
}
