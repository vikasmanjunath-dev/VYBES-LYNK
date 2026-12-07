import { useState } from 'react';
import { CAMPUS } from '../config/campus';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { Button } from './ui/Button';
import { TextAreaField } from './ui/Field';

/** Shown on the "restricted" screen: ask a moderator to look again. */
export function AppealForm() {
  const { toast } = useToast();
  const { t } = useT();
  const mine = useAsync(() => api.appeals.mine(), []);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const a = mine.data;
  if (mine.loading && !a) return null;
  if (a?.status === 'pending') return <p className="rounded-xl bg-[rgb(var(--fill)/0.14)] p-3 text-sm" data-testid="appeal-pending">{t('ap.pending').replace('{n}', String(CAMPUS.moderationSlaHours))}</p>;
  async function submit() {
    setBusy(true);
    try { await api.appeals.submit(text); setText(''); toast({ title: t('ap.sent'), tone: 'success' }); mine.reload(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(false); }
  }
  return (
    <div className="space-y-2 text-left">
      {a?.status === 'upheld' && <p className="rounded-xl bg-[rgb(var(--fill)/0.14)] p-3 text-sm">{t('ap.upheld')}{a.decision_note ? ` ${t('ap.note').replace('{x}', () => a.decision_note ?? '')}` : ''}</p>}
      <TextAreaField label={t('ap.label')} rows={3} value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} hint={t('ap.hint')} />
      <Button className="w-full" loading={busy} disabled={text.trim().length < 10} onClick={() => void submit()}>{t('ap.send')}</Button>
    </div>
  );
}
