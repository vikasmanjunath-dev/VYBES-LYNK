import { useT } from '../hooks/useT';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from './ui/Button';
import { CardSkeletons, EmptyState, ErrorState } from './ui/Feedback';
import { InviteButton } from './InviteButton';
import { SuggestionCard } from './SuggestionCard';
import { useAuth } from '../context/AuthContext';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { api } from '../lib/api';
import { addDismissed, loadDismissed } from '../lib/match';
import { SUGGESTION_LIMITS } from '../lib/types';

/** Ranked suggestions with reasons. `max` caps how many are shown (Dashboard shows 3). */
export function ForYou({ max, compact, throughConnections }: { max?: number; compact?: boolean; throughConnections?: boolean }) {
  const { userId, profile } = useAuth();
  const { t } = useT();
  const [limit, setLimit] = useState(10);
  const [gone, setGone] = useState<Set<string>>(() => (userId ? loadDismissed(userId) : new Set()));
  const q = useLiveQuery(() => api.profiles.suggestions({ limit: max ? Math.min(max + 6, 20) : limit, offset: 0 }), [limit, max], { poll: { activeMs: 120_000, idleMs: 300_000, idleAfterMs: 120_000 } });
  const rows = useMemo(() => (q.data ?? []).filter((s) => !gone.has(s.id) && (!throughConnections || s.mutuals > 0)).slice(0, max ?? 100), [q.data, gone, max, throughConnections]);
  const dismiss = (id: string) => { if (userId) setGone(addDismissed(userId, id)); };

  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;
  if (q.loading && q.data === null) return <CardSkeletons count={compact ? 2 : 3} />;
  if (rows.length === 0) {
    const noTags = (profile?.interests.length ?? 0) + (profile?.vibes.length ?? 0) === 0;
    return (
      <EmptyState title={t(noTags ? 'fy.noTags' : throughConnections ? 'fy.noVia' : 'fy.none')}
        action={noTags ? <Link to="/profile"><Button size="sm">{t('fy.edit')}</Button></Link> : throughConnections ? undefined : <InviteButton />}>
        {t(noTags ? 'fy.noTagsB' : throughConnections ? 'fy.noViaB' : 'fy.noneB')}
      </EmptyState>
    );
  }
  return (
    <>
      <ul className="space-y-3" data-testid="suggestions">
        {rows.map((s, i) => <li key={s.id}><SuggestionCard s={s} myBranch={profile?.branch} myYear={profile?.year} index={i} onDismiss={dismiss} onBlocked={q.reload} /></li>)}
      </ul>
      {!max && (q.data?.length ?? 0) >= limit && limit < SUGGESTION_LIMITS.maxLimit && (
        <div className="mt-4 flex justify-center"><Button loading={q.loading} onClick={() => setLimit((l) => Math.min(l + 10, SUGGESTION_LIMITS.maxLimit))}>{t('fi.more')}</Button></div>
      )}
    </>
  );
}
