import { clearSent } from '../lib/sessionState';
import { useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { isString, useSessionState } from '../hooks/useSessionState';
import { useT } from '../hooks/useT';
import { friendlyMessage } from '../lib/errors';
import { api } from '../lib/api';
import { previousPath } from '../lib/route';
import { FEEDBACK_KINDS, FEEDBACK_MAX, FEEDBACK_MIN, type FeedbackKind } from '../lib/types';
import { Button } from './ui/Button';
import { Segmented } from './ui/Chip';
import { TextAreaField } from './ui/Field';

/** Profile > Send feedback. The screen the person came from is attached so a bug report says where it happened. */
export function FeedbackSection() {
  const { t } = useT();
  const { toast } = useToast();
  const { pathname } = useLocation();
  const [kind, setKind] = useState<FeedbackKind>('bug');
  const [text, setText] = useSessionState('draft:feedback', '', isString, (v) => v === '');
  const [busy, setBusy] = useState(false);
  const ok = text.trim().length >= FEEDBACK_MIN;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ok || busy) return;
    setBusy(true);
    try {
      await api.feedback.send(kind, text, previousPath(pathname) ?? undefined);
      setText((now) => clearSent(now, text));
      toast({ title: t('fb.thanks'), tone: 'success' });
    } catch (err) { toast({ title: friendlyMessage(err), tone: 'error' }); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="card space-y-3 p-4" data-testid="feedback-form">
      <p className="text-[0.9375rem] text-muted">{t('fb.hint')}</p>
      <Segmented<FeedbackKind> label={t('fb.kind')} value={kind} onChange={setKind} options={FEEDBACK_KINDS.map((k) => ({ value: k.id, label: t(`fb.k.${k.id}`) }))} />
      <TextAreaField label={t('fb.label')} value={text} onChange={(e) => setText(e.target.value)} maxLength={FEEDBACK_MAX} rows={4} hint={`${text.length}/${FEEDBACK_MAX}`} />
      <Button type="submit" variant="primary" loading={busy} disabled={!ok}>{t('fb.send')}</Button>
    </form>
  );
}
