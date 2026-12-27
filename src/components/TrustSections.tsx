import { notifyPermission, requestNotify, testNotify } from '../lib/browserNotify';
import { quietNow } from '../lib/trust';
import { deviceLocale } from '../lib/badgeText';
import { shareOrCopy } from '../lib/share';
import { QrCode as QrCodeIcon, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, ButtonLink } from './ui/Button';
import { CAMPUS } from '../config/campus';
import { useToast } from '../context/ToastContext';
import { useT } from '../hooks/useT';
import { inviteText, joinUrl } from '../lib/invite';
import { EmptyState, ErrorState, Spinner } from './ui/Feedback';
import { Toggle } from './ui/Toggle';
import { useAuth } from '../context/AuthContext';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { loadNotify, loadQuiet, NOTIFY_KINDS, saveNotify, saveQuiet, type NotifyKind, type NotifyPrefs, type QuietHours } from '../lib/trust';
import { appOrigin } from '../lib/native';

/** Daily window with no pop-ups. Stored on this device only; unread counts and badges still update. */
export function QuietHoursSection() {
  const { t } = useT();
  const { userId } = useAuth();
  const [q, setQ] = useState<QuietHours>(() => loadQuiet(userId ?? ''));
  useEffect(() => { if (userId) setQ(loadQuiet(userId)); }, [userId]);
  const update = (patch: Partial<QuietHours>) => {
    const next = { ...q, ...patch };
    setQ(next);
    if (userId) saveQuiet(userId, next);
  };
  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-center justify-between gap-3">
        <div><p className="text-[1.0625rem] font-semibold">{t('qh.title')}</p><p className="text-[0.8125rem] text-muted">{t('qh.text')}</p></div>
        <Toggle checked={q.on} onChange={(v) => update({ on: v })} label={t('qh.title')} />
      </div>
      {q.on && (
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{t('qh.from')}
            <input type="time" className="input mt-1.5 w-full normal-case tracking-normal text-ink" value={q.start} onChange={(e) => e.target.value && update({ start: e.target.value })} />
          </label>
          <label className="space-y-1.5 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{t('qh.until')}
            <input type="time" className="input mt-1.5 w-full normal-case tracking-normal text-ink" value={q.end} onChange={(e) => e.target.value && update({ end: e.target.value })} />
          </label>
        </div>
      )}
    </div>
  );
}

/** Which pop-ups appear at all. Stored on this device only; unread counts and badges still update. */
export function NotifyTypesSection() {
  const { t } = useT();
  const { userId } = useAuth();
  const [n, setN] = useState<NotifyPrefs>(() => loadNotify(userId ?? ''));
  useEffect(() => { if (userId) setN(loadNotify(userId)); }, [userId]);
  const set = (kind: NotifyKind, v: boolean) => { const next = { ...n, [kind]: v }; setN(next); if (userId) saveNotify(userId, next); };
  return (
    <div className="card divide-y divide-line p-0" role="group" aria-label={t('nt.group')}>
      {NOTIFY_KINDS.map((k) => (
        <div key={k.kind} className="flex items-center justify-between gap-3 p-4">
          <div><p className="text-[1.0625rem] font-semibold">{t(`nt.${k.kind}`)}</p><p className="text-[0.8125rem] text-muted">{t(`nt.${k.kind}H`)}</p></div>
          <Toggle checked={n[k.kind]} onChange={(v) => set(k.kind, v)} label={t(`nt.${k.kind}`)} />
        </div>
      ))}
    </div>
  );
}

/** What happened to the reports I filed: open / no action / action taken. Never the sanction or the moderator's note. */
export function MyReportsSection() {
  const { t } = useT();
  const reports = useAsync(() => api.safety.myReports(30), []);
  if (reports.error) return <ErrorState message={reports.error} onRetry={reports.reload} />;
  if (!reports.data) return <Spinner />;
  if (reports.data.length === 0) return <EmptyState title={t('mr2.none')}>{t('mr2.noneT')}</EmptyState>;
  return (
    <ul className="card rows overflow-hidden" data-testid="my-reports">
      {reports.data.map((r, i) => (
        <li key={`${r.kind}-${r.created_at}-${i}`} className="p-3">
          <p className="truncate font-semibold">{r.subject}</p>
          <p className="text-[0.8125rem] text-muted">{t(`rk.${r.kind}`)} · {new Date(r.created_at).toLocaleDateString(deviceLocale(), { day: 'numeric', month: 'short' })}</p>
          <p className="mt-1 text-[0.9375rem]" data-outcome={r.outcome}>{t(`ro.${r.outcome}`)}</p>
        </li>
      ))}
    </ul>
  );
}

/** Invite friends: share or copy the sign-up link, or open the printable QR poster. Nothing about the invite is tracked. */
export function InviteSection() {
  const { toast } = useToast();
  const { t } = useT();
  const url = joinUrl(appOrigin());
  async function share() {
    const text = inviteText(CAMPUS.name, url);
    const r = await shareOrCopy({ text }, text);
    if (r === 'copied') toast({ title: t('inv.copied'), tone: 'success' });
    else if (r === 'failed') toast({ title: t('inv.fail'), tone: 'info' });
  }
  return (
    <div className="card space-y-3 p-4">
      <p className="text-[0.8125rem] text-muted">{t('inv.hint')}</p>
      <p className="break-all text-[0.9375rem] font-semibold" data-testid="invite-url">{url}</p>
      <div className="flex flex-wrap gap-2">
        <Button icon={<Share2 className="h-4 w-4" aria-hidden />} onClick={() => void share()}>{t('inv.share')}</Button>
        <ButtonLink to="/join" icon={<QrCodeIcon className="h-4 w-4" aria-hidden />}>{t('inv.qr')}</ButtonLink>
      </div>
    </div>
  );
}

export function TestAlert() {
  const { t } = useT();
  const { userId } = useAuth();
  const [said, setSaid] = useState('');
  async function send() {
    const perm = notifyPermission() === 'default' ? await requestNotify() : notifyPermission();
    if (perm !== 'granted') { setSaid(t(perm === 'unsupported' ? 'na.none' : 'na.blocked')); return; }
    if (quietNow(userId ?? '')) { setSaid(t('na.quiet')); return; }
    testNotify(t('na.title'), t('na.body'));
    setSaid(t('na.sent'));
  }
  return (
    <div className="card mt-2 p-4">
      <Button size="sm" variant="secondary" className="!min-h-11" onClick={() => void send()}>{t('na.btn')}</Button>
      <p role="status" className="mt-1 text-[0.8125rem] text-muted">{said}</p>
    </div>
  );
}
