import { readSession } from '../lib/sessionState';
import { isString } from '../hooks/useSessionState';
import { BadgeCheck, CalendarDays, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useT } from '../hooks/useT';
import { dateLocale } from '../lib/badgeText';
import { formatMeet, meetIsPast } from '../lib/circles';
import { CountdownChip } from './CountdownChip';
import { enter, m } from '../lib/motion';
import type { Circle } from '../lib/types';
import { NewTag } from './NewTag';
import { Chip } from './ui/Chip';

/** Browse-list card. The whole card is one link to the circle; joining happens on the circle page (one clear place for the rules). */
export function CircleCard({ circle, index = 0, official = false }: { circle: Circle; index?: number; official?: boolean }) {
  const { t, lang } = useT();
  const meet = !meetIsPast(circle.meet_at) ? formatMeet(circle.meet_at, dateLocale(lang)[0] ?? 'en-IN') : null;
  return (
    <m.article {...enter(index)} className="card relative p-4 transition-colors hover:bg-[rgb(var(--fill)/0.06)]" data-testid="circle-card">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[1.0625rem] font-semibold leading-snug">
          <Link to={`/circles/${circle.id}`} className="after:absolute after:inset-0 after:content-['']">{circle.name}</Link>
        </h3>
        <span className="flex shrink-0 items-center gap-1.5"><NewTag at={circle.created_at} hours={48} /><Chip tone="accent">{t(`cd.topic.${circle.topic}`)}</Chip></span>
      </div>
      {official && <p className="mt-1 inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-accent" data-testid="official-badge"><BadgeCheck className="h-4 w-4" aria-hidden /> {t('cd.official')}</p>}
      {circle.description && <p className="mt-1 line-clamp-2 text-[0.9375rem] text-muted">{circle.description}</p>}
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.875rem] text-muted">
        <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" aria-hidden /> {t(circle.member_count === 1 ? 'cd.member1' : 'cd.memberN').replace('{n}', String(circle.member_count))}</span>
        {meet && <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" aria-hidden /> {meet}</span>}
        {meet && circle.meet_at && <CountdownChip at={circle.meet_at} />}
        {circle.is_member && <span className="font-semibold text-accent">{t(circle.my_role === 'owner' ? 'cd.own' : 'cd.joined')}</span>}
        {circle.is_full && !circle.is_member && <span>{t('cd.full')}</span>}
        {circle.is_member && readSession(`draft:circle:${circle.id}`, '', isString).trim() && <span className="font-semibold text-accent">{t('dh.draft')}</span>}
      </p>
    </m.article>
  );
}
