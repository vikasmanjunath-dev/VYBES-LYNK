import type { ReactNode } from 'react';
import { Page } from './layout/Page';
import { ErrorState, Spinner } from './ui/Feedback';
import { Segmented } from './ui/Chip';
import { useState } from 'react';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { ApiError, friendlyMessage } from '../lib/errors';
import type { InsightsDay } from '../lib/types';

const METRICS: ReadonlyArray<{ key: Exclude<keyof InsightsDay, 'day'>; label: string }> = [
  { key: 'signups', label: 'New students' }, { key: 'connections', label: 'Connections made' }, { key: 'messages', label: 'Messages sent' },
  { key: 'posts', label: 'Posts and groups created' }, { key: 'reports', label: 'Reports filed' }, { key: 'errors', label: 'App errors' },
];

/** Bars for one metric. The numbers are also in the accessible name, so the chart is never the only way to read them. */
function Bars({ days, k, label }: { days: InsightsDay[]; k: Exclude<keyof InsightsDay, 'day'>; label: string }) {
  const vals = days.map((d) => d[k]); const max = Math.max(1, ...vals); const total = vals.reduce((a, b) => a + b, 0);
  return (
    <div className="card space-y-2 p-4" data-testid={`insight-${k}`}>
      <div className="flex items-baseline justify-between gap-2"><h3 className="text-sm font-bold">{label}</h3><p className="text-[0.8125rem] text-muted">{total} in {days.length} days</p></div>
      <div role="img" aria-label={`${label}: ${vals.join(', ')} per day, oldest first`} className="flex h-14 items-end gap-[3px]">
        {vals.map((v, i) => <span key={days[i]!.day} className="flex-1 rounded-t bg-accent/70" style={{ height: `${Math.max(v === 0 ? 3 : 8, Math.round((v / max) * 100))}%` }} />)}
      </div>
    </div>
  );
}

/** KR3.3: at most this many error occurrences over the whole pilot. */
const ERROR_BUDGET = 200;
function ErrorBudget({ used, days }: { used: number; days: number }) {
  return <p className={`text-sm font-semibold ${used > ERROR_BUDGET ? 'text-danger' : 'text-muted'}`} data-testid="error-budget">{used} of {ERROR_BUDGET} pilot error budget in the last {days} day{days === 1 ? '' : 's'}{used > ERROR_BUDGET ? ' (over budget)' : ''}.</p>;
}

/** Moderators only: counts per day and the app errors users hit. No person is ever named here. */
export function InsightsPanel({ toggle }: { toggle: ReactNode }) {
  const [range, setRange] = useState<'7' | '14' | '30'>('14');
  const ins = useAsync(() => api.monitor.insights(Number(range)), [range]);
  const errs = useAsync(() => api.monitor.errors(Number(range)), [range]);
  // App errors are not tied to a campus, so only a super admin may read them; for a campus moderator the section is left out.
  const noErrorAccess = errs.error === friendlyMessage(new ApiError('forbidden'));
  const t = ins.data?.totals;
  const tile = (label: string, v: number | undefined, bad = false) => (
    <div className="rounded-xl bg-[rgb(var(--fill)/0.12)] p-3"><p className="text-[0.75rem] text-muted">{label}</p><p className={`text-lg font-bold ${bad ? 'text-danger' : ''}`}>{v ?? '-'}</p></div>);
  return (
    <Page title="Insights" subtitle="Counts per day and app errors. No names, no message content.">
      {toggle}
      <Segmented<'7' | '14' | '30'> label="Period" value={range} onChange={setRange} options={[{ value: '7', label: '7 days' }, { value: '14', label: '14 days' }, { value: '30', label: '30 days' }]} />
      {ins.error ? <div className="mt-4"><ErrorState message={ins.error} onRetry={ins.reload} /></div> : !ins.data ? <div className="mt-4"><Spinner label="Loading insights" /></div> : (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" data-testid="insight-totals">
            {tile('Students', t?.students)}{tile('Verified', t?.verified)}{tile('Connections', t?.connections)}{tile('Open reports', t?.open_reports, (t?.open_reports ?? 0) > 0)}{tile('Errors today', t?.errors_today, (t?.errors_today ?? 0) > 0)}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">{METRICS.map((m) => <Bars key={m.key} days={ins.data!.days} k={m.key} label={m.label} />)}</div>
        </div>
      )}
      {!noErrorAccess && <section aria-label="App errors" className="mt-6 space-y-2">
        <h2 className="text-base font-bold">App errors</h2>
        {errs.data && ins.data && <ErrorBudget used={ins.data.days.reduce((n, d) => n + d.errors, 0)} days={ins.data.days.length} />}
        {errs.error ? <ErrorState message={errs.error} onRetry={errs.reload} /> : !errs.data ? <Spinner label="Loading errors" /> : errs.data.length === 0 ? (
          <p className="text-sm text-muted" data-testid="no-errors">No errors reported in this period.</p>
        ) : (
          <ul className="space-y-2" data-testid="error-list">
            {errs.data.map((e) => (
              <li key={e.fingerprint} className="card space-y-1 p-3">
                <p className="break-words text-[0.9375rem] font-semibold">{e.name}: {e.message}</p>
                <p className="text-[0.8125rem] text-muted">{e.total} time{e.total === 1 ? '' : 's'} on {e.days_seen} day{e.days_seen === 1 ? '' : 's'} · {e.route || '/'} · release {e.release} · {e.kind}</p>
                {e.components.length > 0 && <p className="text-[0.75rem] text-muted">In: {e.components.join(' > ')}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>}
    </Page>
  );
}
