import { CheckCircle2, QrCode as QrIcon } from 'lucide-react';
import { ErrorState } from './ui/Feedback';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useT } from '../hooks/useT';
import { useToast } from '../context/ToastContext';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { checkinPath, type CampusEvent } from '../lib/types';
import { Button } from './ui/Button';
import { TextField } from './ui/Field';
import { appOrigin } from '../lib/native';

const QrCode = lazy(() => import('./QrCode'));
const HOUR = 3_600_000;
const POLL = { activeMs: 20_000, idleMs: 120_000, idleAfterMs: 120_000 } as const;

/** Check-in opens an hour before the start and closes an hour after the end (same window as the server). */
export function checkinOpen(e: Pick<CampusEvent, 'starts_at' | 'ends_at' | 'phase'>, now = Date.now()): boolean {
  if (e.phase === 'cancelled') return false;
  const start = new Date(e.starts_at).getTime();
  const end = e.ends_at ? new Date(e.ends_at).getTime() : start + 3 * HOUR;
  return now >= start - HOUR && now <= end + HOUR;
}

/** Host: QR + code to show at the door, and live counts (never names). */
export function HostCheckIn({ event }: { event: CampusEvent }) {
  const { t } = useT();
  const code = useLiveQuery(() => api.events.checkinCode(event.id), [event.id], { poll: { activeMs: 600_000, idleMs: 600_000, idleAfterMs: 60_000 } });
  const stats = useLiveQuery(() => api.events.stats(event.id), [event.id], { poll: POLL });
  const s = stats.data;
  const url = code.data ? `${appOrigin()}${checkinPath(event.id, code.data)}` : null;
  const open = checkinOpen(event);
  return (
    <section className="card space-y-4 p-4" aria-label={t('ci.aria')} data-testid="host-checkin">
      <h2 className="flex items-center gap-2 text-[1.0625rem] font-bold"><QrIcon className="h-5 w-5 text-accent" aria-hidden /> {t('ci.title')}</h2>
      {s && (
        <dl className="grid grid-cols-4 gap-2 text-center" data-testid="event-stats">
          {([['going', 'ci.going', s.going], ['checked-in', 'ci.in', s.checked_in], ['waitlist', 'ci.wait', s.waitlist], ['interested', 'bg.interested', s.interested]] as const).map(([k, label, v]) => (
            <div key={k} className="rounded-xl bg-[rgb(var(--fill)/0.08)] p-2"><dd className="text-xl font-bold" data-testid={`stat-${k}`}>{v}</dd><dt className="text-[0.75rem] text-muted">{t(label)}</dt></div>
          ))}
        </dl>
      )}
      {s && s.capacity != null && <p className="text-[0.8125rem] text-muted">{t('ci.seats').replace('{p}', String(Math.round((s.going / s.capacity) * 100))).replace('{c}', String(s.capacity))}{s.going > 0 && ` · ${t('ci.ofThose').replace('{p}', String(Math.round((s.checked_in / s.going) * 100)))}`}.</p>}
      {code.error && !code.data && <ErrorState message={code.error} onRetry={code.reload} />}
      {code.data && url && (
        <div className="flex flex-col items-center gap-2">
          <Suspense fallback={<div className="h-[200px] w-[200px]" />}><QrCode value={url} size={200} label={t('ci.qr')} /></Suspense>
          <p className="text-[0.8125rem] text-muted">{t(open ? 'ci.scan' : 'ci.later')}</p>
          <p className="font-mono text-2xl font-bold tracking-[0.3em]" data-testid="checkin-code" aria-label={t('ci.codeAria').replace('{c}', code.data.split('').join(' '))}>{code.data}</p>
        </div>
      )}
      <p className="text-[0.8125rem] text-muted">{t('ci.private')}</p>
    </section>
  );
}

/** Guest who is going: type the host's code (or arrive here from the QR, which fills it in). */
export function GuestCheckIn({ event }: { event: CampusEvent }) {
  const { toast } = useToast();
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const [code, setCode] = useState(params.get('checkin') ?? '');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const tried = useRef(false);

  async function submit(c: string) {
    setBusy(true);
    try { await api.events.checkin(event.id, c); setDone(true); toast({ title: t('ci.done'), tone: 'success' }); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    const c = params.get('checkin');
    if (c && !tried.current) {
      tried.current = true;
      setParams((p) => { p.delete('checkin'); return p; }, { replace: true });
      void submit(c);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (done) return <p role="status" className="flex items-center gap-2 rounded-xl bg-ok/10 p-3 text-[0.9375rem] font-semibold text-ok" data-testid="checked-in"><CheckCircle2 className="h-5 w-5" aria-hidden /> {t('ci.in')}</p>;
  return (
    <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) void submit(code); }} data-testid="guest-checkin">
      <TextField className="flex-1" label={t('ci.code')} value={code} maxLength={8} autoCapitalize="characters" autoComplete="off" onChange={(x) => setCode(x.target.value.toUpperCase())} />
      <Button type="submit" loading={busy} disabled={code.trim().length < 4}>{t('ci.btn')}</Button>
    </form>
  );
}
