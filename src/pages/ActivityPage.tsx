import { Bell, CalendarClock, Check, Megaphone, MessageCircle, UserPlus } from 'lucide-react';
import { useEffect } from 'react';
import { isOneOf, useSessionState } from '../hooks/useSessionState';
import { Link } from 'react-router-dom';
import { Page } from '../components/layout/Page';
import { Segmented } from '../components/ui/Chip';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/Feedback';
import { useAuth } from '../context/AuthContext';
import { useT } from '../hooks/useT';
import { useActivity } from '../hooks/useActivity';
import { activityLink, agoText, activityText, clearActivity, filterActivity, loadSeen, type ActivityFilter, markActivitySeen, type ActivityItem } from '../lib/activity';

const ICON = { request: UserPlus, accept: Check, message: MessageCircle, notice: Megaphone, reminder: CalendarClock } as const;

/** Pop-ups, club notices and event reminders, kept on this device so a missed or switched-off pop-up can still be found. */
export default function ActivityPage() {
  const { userId } = useAuth();
  const { t } = useT();
  const verbs = { request: t('act.request'), accept: t('act.accept'), message: t('act.message'), notice: t('act.notice'), reminder: t('act.reminder') };
  const ago = { now: t('time.now'), min: t('time.min'), hour: t('time.hour') };
  const { items } = useActivity(userId);
  const [filter, setFilter] = useSessionState<ActivityFilter>('filter:activity', 'all', isOneOf<ActivityFilter>(['all', 'people', 'message', 'campus'] as const));
  const shown = filterActivity(items, filter);
  // Entries newer than the previous visit are marked "New"; the visit itself then resets the dashboard badge.
  const seenBefore = userId ? loadSeen(userId) : null;
  useEffect(() => { if (userId) markActivitySeen(userId); }, [userId]);
  const fresh = (i: ActivityItem) => !seenBefore || Date.parse(i.at) > Date.parse(seenBefore);

  return (
    <Page title={t('act.title')} subtitle={t('act.sub')}>
      {items.length === 0 ? (
        <EmptyState icon={<Bell className="h-6 w-6" aria-hidden />} title={t('act.empty')}>{t('act.emptyHint')}</EmptyState>
      ) : (
        <>
          <div className="mb-3">
            <Segmented<ActivityFilter> label={t('act.show')} value={filter} onChange={setFilter}
              options={(['all', 'people', 'message', 'campus'] as const).map((v) => ({ value: v, label: t(`act.f.${v}`) }))} />
          </div>
          {shown.length === 0 ? <p className="text-sm text-muted">{t('act.none')}</p> : <ul className="card divide-y-[0.5px] divide-line" data-testid="activity-list">
            {shown.map((i) => {
              const Icon = ICON[i.kind];
              return (
                <li key={i.id}>
                  <Link to={activityLink(i)} className="flex min-h-[52px] items-center gap-3 px-4 py-2.5">
                    <Icon className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                    <span className="min-w-0 flex-1 text-[0.9375rem]">{activityText(i, verbs)}<span className="block text-[0.8125rem] text-muted">{agoText(i.at, Date.now(), ago)}</span></span>
                    {fresh(i) && <span className="rounded-full bg-accent/12 px-2 py-0.5 text-[0.75rem] font-semibold text-accent">{t('act.new')}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>}
          <div className="mt-4"><Button variant="ghost" onClick={() => userId && clearActivity(userId)}>{t('act.clear')}</Button></div>
        </>
      )}
    </Page>
  );
}
