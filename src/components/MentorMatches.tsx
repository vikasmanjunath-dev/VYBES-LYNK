import { GraduationCap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAsync } from '../hooks/useAsync';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { Avatar } from './ui/Avatar';

/** Shown on Boards when one of my open mentor posts has a match on the same subject. Same branch and more senior people come first. */
export function MentorMatches({ reloadKey }: { reloadKey?: unknown }) {
  const q = useAsync(() => api.boards.mentorMatches(), [reloadKey]);
  const { t } = useT();
  const rows = q.data ?? [];
  if (rows.length === 0) return null;
  return (
    <section className="card mt-4 space-y-2 border-accent/30 p-4" aria-label={t('mm.label')} data-testid="mentor-matches">
      <h2 className="flex items-center gap-2 text-sm font-bold"><GraduationCap className="h-4 w-4" aria-hidden />{t('mm.title')}</h2>
      <ul className="space-y-2">
        {rows.slice(0, 5).map((m) => (
          <li key={`${m.my_post}-${m.id}`} className="flex items-center gap-2">
            <Avatar name={m.author_name} id={m.author_id} url={m.author_avatar} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.9375rem] font-semibold"><Link to={`/u/${m.author_id}`} className="hover:underline">{m.author_name}</Link></p>
              <p className="truncate text-[0.8125rem] text-muted">
                {t(m.my_kind === 'mentor_ask' ? 'mm.offers' : 'mm.wants').replace('{x}', () => m.subject)} · {m.author_branch}, {t('fi.yearN').replace('{n}', String(m.author_year))}{m.same_branch ? ` · ${t('mm.yours')}` : ''}
              </p>
            </div>
            <Link to={`/u/${m.author_id}`} className="inline-flex min-h-[44px] items-center text-[0.8125rem] font-semibold text-accent">{t('mm.view')}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
