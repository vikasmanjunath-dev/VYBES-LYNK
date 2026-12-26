import { BadgeCheck, CircleAlert, Clock, IdCard, Mail, ShieldQuestion } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CAMPUS } from '../config/campus';
import { useT } from '../hooks/useT';
import type { Key } from '../lib/i18n';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import type { MyVerification, VerificationMethod } from '../lib/types';
import { forgetLevels } from '../lib/verifyCache';
import { validateEmail, validateUsn } from '../lib/validation';
import { PhotoSender } from './ChatPhoto';
import { Button } from './ui/Button';
import { ErrorState, Spinner } from './ui/Feedback';
import { SelectField, TextField } from './ui/Field';

const HOW: Record<string, Key> = { listed: 'vf.listed', email: 'vf.email', moderator: 'vf.moderator' };

/** Profile > Verification. Nothing here blocks anything: unverified students simply show a red "!" next to their name. */
export function VerificationSection() {
  const { t } = useT();
  const v = useAsync(() => api.verification.mine(), []);
  if (v.error) return <ErrorState message={v.error} onRetry={v.reload} />;
  if (!v.data) return <Spinner />;
  const d = v.data;

  if (d.verification !== 'none') {
    return (
      <div className="card flex items-start gap-3 p-4" data-testid="verified-card">
        <BadgeCheck className="mt-0.5 h-6 w-6 shrink-0 text-accent" aria-hidden />
        <div>
          <p className="font-bold">{t('vm.yes')}</p>
          <p className="text-sm text-muted">{t('vf.auto').replace('{how}', t(HOW[d.verification] ?? 'vf.other'))}</p>
        </div>
      </div>
    );
  }
  return <Unverified d={d} reload={v.reload} />;
}

function Unverified({ d, reload }: { d: MyVerification; reload: () => void }) {
  const { t } = useT();
  const domain = CAMPUS.allowedEmailDomains[0];
  return (
    <div className="space-y-3" data-testid="unverified-card">
      <div className="card flex items-start gap-3 p-4">
        <CircleAlert className="mt-0.5 h-6 w-6 shrink-0 text-danger" aria-hidden />
        <div>
          <p className="font-bold">{t('vm.no')}</p>
          <p className="text-sm text-muted">{t('vf.notB')}</p>
        </div>
      </div>
      {!d.has_usn && <AddUsn onDone={() => { forgetLevels(); reload(); }} />}
      <CollegeEmail domain={domain} />
      <IdCardPhoto d={d} reload={reload} />
      <AskModerator d={d} reload={reload} />
    </div>
  );
}

function CollegeEmail({ domain }: { domain?: string }) {
  const { t } = useT();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [err, setErr] = useState<string | undefined>();
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function send(e: FormEvent) {
    e.preventDefault();
    const bad = validateEmail(email, CAMPUS.allowedEmailDomains, []);
    setErr(bad ?? undefined);
    if (bad) return;
    setBusy(true);
    try { await api.verification.startCollegeEmail(email); setSent(email.trim().toLowerCase()); }
    catch (x) { toast({ title: friendlyMessage(x), tone: 'error' }); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={send} className="card space-y-3 p-4" noValidate aria-label={t('vf.byEmail')}>
      <div className="flex items-center gap-2 font-bold"><Mail className="h-5 w-5 text-accent" aria-hidden /> {t('au.email')}</div>
      {sent ? (
        <p role="status" className="text-sm">{t('vf.sentA')} <b>{sent}</b>{t('vf.sentB')}</p>
      ) : (
        <>
          <TextField label={t('vf.yourEmail')} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={err}
            hint={domain ? t('vf.ends').replace('{d}', domain) : undefined} />
          <Button type="submit" variant="primary" loading={busy}>{t('vf.sendLink')}</Button>
        </>
      )}
    </form>
  );
}

function AddUsn({ onDone }: { onDone: () => void }) {
  const { t } = useT();
  const { toast } = useToast();
  const [usn, setUsn] = useState('');
  const [err, setErr] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    const bad = validateUsn(usn);
    setErr(bad ?? undefined);
    if (bad) return;
    setBusy(true);
    try { await api.verification.setUsn(usn); toast({ title: t('vf.usnSaved'), tone: 'success' }); onDone(); }
    catch (x) { toast({ title: friendlyMessage(x), tone: 'error' }); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={save} className="card space-y-3 p-4" noValidate aria-label={t('vf.addUsn')}>
      <p className="font-bold">{t('vf.gotUsn')}</p>
      <TextField label="USN" autoCapitalize="characters" value={usn} onChange={(e) => setUsn(e.target.value)} error={err} hint={t('vf.onlyYou')} />
      <Button type="submit" loading={busy}>{t('vf.saveUsn')}</Button>
    </form>
  );
}

const REASONS: { v: VerificationMethod; label: Key }[] = [
  { v: 'no_college_email', label: 'vf.r1' },
  { v: 'no_usn', label: 'vf.r2' },
  { v: 'other', label: 'vf.r3' },
];

function AskModerator({ d, reload }: { d: MyVerification; reload: () => void }) {
  const { t } = useT();
  const { toast } = useToast();
  const [picked, setMethod] = useState<VerificationMethod>(d.has_usn ? 'no_college_email' : 'no_usn');
  const method = picked === 'no_usn' && d.has_usn ? 'no_college_email' : picked;   // the USN can be added while this form is open
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const r = d.request;

  if (r?.status === 'pending') {
    return (
      <div className="card flex items-start gap-3 p-4" role="status">
        <Clock className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden />
        <div className="space-y-2">
          <p className="font-bold">{t('vf.looking')}</p>
          <p className="text-sm text-muted">{t('vf.reply').replace('{n}', String(CAMPUS.moderationSlaHours))}{d.typical_hours != null ? t('vf.lately').replace('{t}', d.typical_hours < 1 ? t('vf.under') : t('vf.hours').replace('{n}', String(d.typical_hours))) : ''}{t('vf.nothing')}</p>
          {r.method === 'id_card' && <p className="text-sm text-muted">Your ID photo is deleted the moment a moderator decides.</p>}
          <CancelRequest reload={reload} />
        </div>
      </div>
    );
  }
  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try { await api.verification.request(method, note); toast({ title: t('vf.sentMod'), tone: 'success' }); reload(); }
    catch (x) { toast({ title: friendlyMessage(x), tone: 'error' }); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={send} className="card space-y-3 p-4" aria-label={t('vf.askAria')}>
      <div className="flex items-center gap-2 font-bold"><ShieldQuestion className="h-5 w-5 text-accent" aria-hidden /> {t('vf.ask')}</div>
      {r?.status === 'rejected' && <p className="text-sm text-muted">{t('vf.rejected')}{r.decision_note ? `: ${r.decision_note}${/[.!?।]$/.test(r.decision_note) ? '' : '.'}` : '.'}{t('vf.again')}</p>}
      <p className="text-sm text-muted">{t('vf.noEmail').replace('{n}', String(CAMPUS.moderationSlaHours))}</p>
      <SelectField label={t('vf.why')} value={method} onChange={(e) => setMethod(e.target.value as VerificationMethod)}>
        {REASONS.filter((o) => o.v !== 'no_usn' || !d.has_usn).map((o) => <option key={o.v} value={o.v}>{t(o.label)}</option>)}
      </SelectField>
      <TextField label={t('vf.helps')} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)}
        hint={t('vf.helpsH')} />
      <Button type="submit" loading={busy}>{t('vf.send')}</Button>
      <p className="text-[0.8125rem] text-muted">{t('vf.see')} <Link to="/safety" className="font-bold text-accent hover:underline">{t('sf.title')}</Link> {t('vf.reviews')}</p>
    </form>
  );
}

function CancelRequest({ reload }: { reload: () => void }) {
  const { t } = useT();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  async function cancel() {
    setBusy(true);
    try { await api.verification.cancelRequest(); toast({ title: t('vf.withdrawn'), tone: 'success' }); reload(); }
    catch (x) { toast({ title: friendlyMessage(x), tone: 'error' }); }
    finally { setBusy(false); }
  }
  return <Button size="sm" variant="ghost" loading={busy} onClick={() => void cancel()}>{t('vf.withdraw')}</Button>;
}

/** Verify by sending a photo of the college ID card; only moderators can see it, and it is deleted when they decide. */
function IdCardPhoto({ d, reload }: { d: MyVerification; reload: () => void }) {
  const { toast } = useToast();
  const { t } = useT();
  if (d.request?.status === 'pending') return null;
  return (
    <div className="card space-y-3 p-4" data-testid="id-card-card">
      <div className="flex items-center gap-2 font-bold"><IdCard className="h-5 w-5 text-accent" aria-hidden /> {t('ts.idTitle')}</div>
      <p className="text-sm text-muted">A moderator checks it and verifies you. Only moderators can see it, it is deleted the moment they decide, and nobody else ever sees it.</p>
      <p className="text-sm text-muted">Cover everything except your name, the college name and your photo (for example your ID number and any barcode).</p>
      <PhotoSender label={t('ts.idPick')} title="Send this ID photo?" confirmLabel="Send to moderators" withCaption={false}
        note="Check that your name and the college are readable and everything else is covered. Moderators only, deleted when they decide."
        onSend={async (photo) => { await api.verification.requestWithId(photo); toast({ title: t('ts.idSent'), tone: 'success' }); reload(); }}
        trigger={(open) => <Button type="button" onClick={open}>{t('ts.idBtn')}</Button>} />
    </div>
  );
}
