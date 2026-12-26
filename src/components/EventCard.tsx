import { readSession } from '../lib/sessionState';
import { isString } from '../hooks/useSessionState';
import { CalendarClock, MapPin, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useT } from '../hooks/useT';
import { badgeText, dateLocale, friendsLine } from '../lib/badgeText';
import { phaseBadge, whenText } from '../lib/events';
import { CountdownChip } from './CountdownChip';
import { enter, m } from '../lib/motion';
import type { CampusEvent } from '../lib/types';
import { NewTag } from './NewTag';
import { Chip } from './ui/Chip';

/** Browse-list card; the whole card is one link to the event. */
export function EventCard({ event, index = 0 }: { event: CampusEvent; index?: number }) {
  const { t, lang } = useT();
  const badge = phaseBadge(event);
  const friends = friendsLine(event.friends_going, event.friend_names, t);
  return (
    <m.article {...enter(index)} className="card relative p-4 transition-colors hover:bg-[rgb(var(--fill)/0.06)]" data-testid="event-card">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[1.0625rem] font-semibold leading-snug">
          <Link to={`/events/${event.id}`} className="after:absolute after:inset-0 after:content-['']">{event.title}</Link>
        </h3>
        <span className="flex shrink-0 items-center gap-1.5"><NewTag at={event.created_at} hours={24} show={event.phase === 'upcoming' || event.phase === 'live'} /><Chip tone="accent">{t(`cd.cat.${event.category}`)}</Chip></span>
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.875rem] text-muted">
        <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-4 w-4" aria-hidden /> {whenText(event, ...dateLocale(lang))}</span>
        {event.phase === 'upcoming' && <CountdownChip at={event.starts_at} />}
        {event.venue && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden /> {event.venue}</span>}
        {(event.is_mine || event.my_rsvp === 'going') && event.phase !== 'cancelled' && readSession(`draft:event:${event.id}`, '', isString).trim() && <span className="font-semibold text-accent">{t('dh.draft')}</span>}
        <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" aria-hidden /> {t(event.capacity ? 'cd.goingOf' : 'cd.going').replace('{n}', String(event.going_count)).replace('{c}', String(event.capacity))}</span>
        {badge && <span className="font-semibold text-accent">{badgeText(badge, t)}</span>}
      </p>
      {friends && <p className="mt-1 text-[0.8125rem] font-medium text-ink/80" data-testid="friends-going">{friends}</p>}
    </m.article>
  );
}
