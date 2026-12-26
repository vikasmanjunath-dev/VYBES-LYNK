import { isString } from '../hooks/useSessionState';
import { readSession } from '../lib/sessionState';
import { CalendarClock, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useT } from '../hooks/useT';
import { badgeText, endsText } from '../lib/badgeText';
import { statusBadge } from '../lib/teamups';
import { enter, m } from '../lib/motion';
import type { Teamup } from '../lib/types';
import { NewTag } from './NewTag';
import { Chip } from './ui/Chip';

/** Browse-list card; the whole card is one link to the post. */
export function TeamupCard({ post, index = 0 }: { post: Teamup; index?: number }) {
  const { t } = useT();
  const ends = endsText(post.expires_at, t);
  const badge = statusBadge(post);
  const live = post.status === 'open' || post.status === 'filled';
  return (
    <m.article {...enter(index)} className="card relative p-4 transition-colors hover:bg-[rgb(var(--fill)/0.06)]" data-testid="teamup-card">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[1.0625rem] font-semibold leading-snug">
          <Link to={`/teamups/${post.id}`} className="after:absolute after:inset-0 after:content-['']">{post.title}</Link>
        </h3>
        <span className="flex shrink-0 items-center gap-1.5"><NewTag at={post.created_at} hours={24} /><Chip tone="accent">{t(`cd.kind.${post.kind}`)}</Chip></span>
      </div>
      {post.details && <p className="mt-1 line-clamp-2 text-[0.9375rem] text-muted">{post.details}</p>}
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.875rem] text-muted">
        {post.subject && <span className="font-medium text-ink/80">{post.subject}</span>}
        <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" aria-hidden /> {t(post.slots === 1 ? 'cd.place1' : 'cd.placeN').replace('{a}', String(post.accepted_count)).replace('{s}', String(post.slots))}</span>
        <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-4 w-4" aria-hidden /> {ends}</span>
        {badge && <span className={live ? 'font-semibold text-accent' : 'font-semibold'}>{badgeText(badge, t)}</span>}
        {(post.is_mine || post.my_response === 'accepted') && readSession(`draft:teamup:${post.id}`, '', isString).trim() && <span className="font-semibold text-accent">{t('dh.draft')}</span>}
      </p>
      {!post.is_mine && <p className="mt-1 text-[0.8125rem] text-muted">{t('cd.by').replace('{name}', post.author_name)} · {post.author_branch}, {t('find.s.year').replace('{n}', String(post.author_year))}</p>}
    </m.article>
  );
}
