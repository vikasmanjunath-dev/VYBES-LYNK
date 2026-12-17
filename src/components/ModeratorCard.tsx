import { Link } from 'react-router-dom';
import { useAsync } from '../hooks/useAsync';
import { useMinuteTick } from '../hooks/useMinuteTick';
import { api } from '../lib/api';
import { reportWait } from '../lib/reportWait';
import { WaitChip } from './ReportWait';

type Row = { created_at: string; category?: string };

/** KR3.1: a moderator should learn about a waiting report on opening the app, not only on opening the queue. */
async function openReports() {
  if (!(await api.moderation.amIAdmin())) return null;
  const queues = await Promise.allSettled([
    api.moderation.reports('open'), api.feed.adminReports('open'), api.moderation.boardReports('open'),
    api.moderation.eventReports('open'), api.moderation.teamupReports('open'), api.moderation.circleReports('open'),
  ]);
  const rows = queues.flatMap((q): Row[] => (q.status === 'fulfilled' ? q.value : []));
  return {
    count: rows.length,
    stalking: rows.filter((r) => r.category === 'stalking'),
    oldest: rows.reduce<string | null>((a, r) => (!a || Date.parse(r.created_at) < Date.parse(a) ? r.created_at : a), null),
    unchecked: queues.filter((q) => q.status === 'rejected').length,
  };
}

/** A stalking report left over 24 h is a reason to pause the service (goals.md), so it is worded apart. */
function stalkingText(rows: readonly Row[]) {
  const late = rows.filter((r) => reportWait(r.created_at)?.overdue).length;
  return late ? `${late} stalking report${late === 1 ? '' : 's'} over 24 h: act now` : `${rows.length} about stalking`;
}

/** Moderation text is English, like the queue it opens. Students see nothing here. */
export function ModeratorCard() {
  const { data } = useAsync(openReports, []);
  useMinuteTick();
  if (!data || (!data.count && !data.unchecked)) return null;
  return (
    <Link to="/admin" className="card mb-4 flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 p-4 hover:bg-[rgb(var(--fill)/0.06)]" data-testid="moderator-card">
      <span className="font-semibold">{data.count ? `${data.count} report${data.count === 1 ? '' : 's'} waiting for review` : 'Report queues need a look'}</span>
      {data.oldest && <WaitChip at={data.oldest} />}
      {data.stalking.length > 0 && <span className="text-sm font-semibold text-danger">{stalkingText(data.stalking)}</span>}
      {data.unchecked > 0 && <span className="text-sm text-muted">{data.unchecked} queue{data.unchecked === 1 ? '' : 's'} could not be checked</span>}
    </Link>
  );
}
