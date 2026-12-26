import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAsync } from '../hooks/useAsync';
import { useMinuteTick } from '../hooks/useMinuteTick';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import type { ModT } from '../lib/i18nMod';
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

/** Hindi/Kannada words live in lib/i18nMod.ts and are fetched only for a moderator who has a card to read. */
function useCardWords(needed: boolean): ModT | undefined {
  const { lang } = useT();
  const [words, setWords] = useState<{ lang: string; m: ModT }>();
  useEffect(() => {
    if (!needed || lang === 'en') return;
    let live = true;
    void import('../lib/i18nMod').then((x) => { if (live) setWords({ lang, m: x.modText(lang) }); }).catch(() => undefined);   // offline: stay in English
    return () => { live = false; };
  }, [needed, lang]);
  return words?.lang === lang ? words.m : undefined;
}

/** A stalking report left over 24 h is a reason to pause the service (goals.md), so it is worded apart. */
function stalkingText(rows: readonly Row[], m?: ModT) {
  const late = rows.filter((r) => reportWait(r.created_at)?.overdue).length;
  if (!late) return m?.('mcStalk', { n: rows.length }) ?? `${rows.length} about stalking`;
  return m?.(late === 1 ? 'mcLate1' : 'mcLateN', { n: late }) ?? `${late} stalking report${late === 1 ? '' : 's'} over 24 h: act now`;
}

/** English until the chosen language arrives. Students see nothing here. */
export function ModeratorCard() {
  const { data } = useAsync(openReports, []);
  useMinuteTick();
  const shown = !!data && (data.count > 0 || data.unchecked > 0);
  const m = useCardWords(shown);
  if (!data || !shown) return null;
  const n = data.count, u = data.unchecked;
  return (
    <Link to="/admin" className="card mb-4 flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 p-4 hover:bg-[rgb(var(--fill)/0.06)]" data-testid="moderator-card">
      <span className="font-semibold">{n ? m?.(n === 1 ? 'mcCount1' : 'mcCountN', { n }) ?? `${n} report${n === 1 ? '' : 's'} waiting for review` : m?.('mcLook') ?? 'Report queues need a look'}</span>
      {data.oldest && <WaitChip at={data.oldest} m={m} />}
      {data.stalking.length > 0 && <span className="text-sm font-semibold text-danger">{stalkingText(data.stalking, m)}</span>}
      {u > 0 && <span className="text-sm text-muted">{m?.(u === 1 ? 'mcUnchecked1' : 'mcUncheckedN', { n: u }) ?? `${u} queue${u === 1 ? '' : 's'} could not be checked`}</span>}
    </Link>
  );
}
