import type { ReactNode } from 'react';
import { Page } from './layout/Page';
import { ErrorState, Spinner } from './ui/Feedback';
import { Segmented } from './ui/Chip';
import { useState } from 'react';
import { useAsync } from '../hooks/useAsync';
import { useModT } from '../hooks/useModT';
import { api } from '../lib/api';
import { ApiError, friendlyMessage } from '../lib/errors';
import type { ModKey } from '../lib/i18nMod';
import type { InsightsDay } from '../lib/types';

const METRICS: ReadonlyArray<{ key: Exclude<keyof InsightsDay, 'day'>; label: ModKey }> = [
  { key: 'signups', label: 'signups' }, { key: 'connections', label: 'connMade' }, { key: 'messages', label: 'msgSent' },
  { key: 'posts', label: 'postsMade' }, { key: 'reports', label: 'filed' }, { key: 'errors', label: 'appErrors' },
];

/** Bars for one metric. The numbers are also in the accessible name, so the chart is never the only way to read them. */
function Bars({ days, k, label }: { days: InsightsDay[]; k: Exclude<keyof InsightsDay, 'day'>; label: string }) {
  const { m } = useModT();
  const vals = days.map((d) => d[k]); const max = Math.max(1, ...vals); const total = vals.reduce((a, b) => a + b, 0);
  return (
    <div className="card space-y-2 p-4" data-testid={`insight-${k}`}>
      <div className="flex items-baseline justify-between gap-2"><h3 className="text-sm font-bold">{label}</h3><p className="text-[0.8125rem] text-muted">{m('inDays', { total, n: days.length })}</p></div>
      <div role="img" aria-label={m('barsAria', { label, vals: vals.join(', ') })} className="flex h-14 items-end gap-[3px]">
        {vals.map((v, i) => <span key={days[i]!.day} className="flex-1 rounded-t bg-accent/70" style={{ height: `${Math.max(v === 0 ? 3 : 8, Math.round((v / max) * 100))}%` }} />)}
      </div>
    </div>
  );
}

/** KR3.3: at most this many error occurrences over the whole pilot. */
const ERROR_BUDGET = 200;
function ErrorBudget({ used, days }: { used: number; days: number }) {
  const { m } = useModT();
  return <p className={`text-sm font-semibold ${used > ERROR_BUDGET ? 'text-danger' : 'text-muted'}`} data-testid="error-budget">{m(days === 1 ? 'budget1' : 'budgetN', { used, max: ERROR_BUDGET, n: days })}{used > ERROR_BUDGET ? m('over') : ''}.</p>;
}

/** Moderators only: counts per day and the app errors users hit. No person is ever named here. */
export function InsightsPanel({ toggle }: { toggle: ReactNode }) {
  const { m } = useModT();
  const [range, setRange] = useState<'7' | '14' | '30'>('14');
  const ins = useAsync(() => api.monitor.insights(Number(range)), [range]);
  const errs = useAsync(() => api.monitor.errors(Number(range)), [range]);
  // App errors are not tied to a campus, so only a super admin may read them; for a campus moderator the section is left out.
  const noErrorAccess = errs.error === friendlyMessage(new ApiError('forbidden'));
  const t = ins.data?.totals;
  const tile = (label: string, v: number | undefined, bad = false) => (
    <div className="rounded-xl bg-[rgb(var(--fill)/0.12)] p-3"><p className="text-[0.75rem] text-muted">{label}</p><p className={`text-lg font-bold ${bad ? 'text-danger' : ''}`}>{v ?? '-'}</p></div>);
  return (
    <Page title={m('insights')} subtitle={m('insSub')}>
      {toggle}
      <Segmented<'7' | '14' | '30'> label={m('period')} value={range} onChange={setRange} options={[{ value: '7', label: m('nDays', { n: 7 }) }, { value: '14', label: m('nDays', { n: 14 }) }, { value: '30', label: m('nDays', { n: 30 }) }]} />
      {ins.error ? <div className="mt-4"><ErrorState message={ins.error} onRetry={ins.reload} /></div> : !ins.data ? <div className="mt-4"><Spinner label={m('insLoading')} /></div> : (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" data-testid="insight-totals">
            {tile(m('students'), t?.students)}{tile(m('verified'), t?.verified)}{tile(m('connections'), t?.connections)}{tile(m('openReports'), t?.open_reports, (t?.open_reports ?? 0) > 0)}{tile(m('errorsToday'), t?.errors_today, (t?.errors_today ?? 0) > 0)}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">{METRICS.map((x) => <Bars key={x.key} days={ins.data!.days} k={x.key} label={m(x.label)} />)}</div>
        </div>
      )}
      {!noErrorAccess && <section aria-label={m('appErrors')} className="mt-6 space-y-2">
        <h2 className="text-base font-bold">{m('appErrors')}</h2>
        {errs.data && ins.data && <ErrorBudget used={ins.data.days.reduce((n, d) => n + d.errors, 0)} days={ins.data.days.length} />}
        {errs.error ? <ErrorState message={errs.error} onRetry={errs.reload} /> : !errs.data ? <Spinner label={m('errLoading')} /> : errs.data.length === 0 ? (
          <p className="text-sm text-muted" data-testid="no-errors">{m('noErrors')}</p>
        ) : (
          <ul className="space-y-2" data-testid="error-list">
            {errs.data.map((e) => (
              <li key={e.fingerprint} className="card space-y-1 p-3">
                <p className="break-words text-[0.9375rem] font-semibold">{e.name}: {e.message}</p>
                <p className="text-[0.8125rem] text-muted">{m(e.total === 1 ? 'time1' : 'timeN', { n: e.total })}{m('onJoin')}{m(e.days_seen === 1 ? 'day1' : 'dayN', { n: e.days_seen })} · {e.route || '/'} · release {e.release} · {e.kind}</p>
                {e.components.length > 0 && <p className="text-[0.75rem] text-muted">{m('errIn', { c: e.components.join(' > ') })}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>}
    </Page>
  );
}
