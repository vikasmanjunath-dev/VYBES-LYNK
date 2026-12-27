import { isSameShape, useSessionState } from '../hooks/useSessionState';
import { useState } from 'react';
import { useT } from '../hooks/useT';
import { useAuth } from '../context/AuthContext';
import { hasBoardErrors, kindMeta, validateBoardForm, type BoardForm } from '../lib/boards';
import { friendlyMessage } from '../lib/errors';
import { fromLocalInput } from '../lib/events';
import { BOARD_GROUPS, BOARD_KINDS, BOARD_LIMITS, type BoardDraft, type BoardKind, type BoardPost } from '../lib/types';
import { Button } from './ui/Button';
import { SelectField, TextAreaField, TextField } from './ui/Field';
import { Modal } from './ui/Modal';

/** New board post. Contact happens through Connect, so there is no phone or email field. */
export function BoardEditor({ open, onClose, onCreate, initialKind = 'lost', copy }: { copy?: BoardPost; open: boolean; onClose: () => void; onCreate: (d: BoardDraft) => Promise<void>; initialKind?: BoardKind }) {
  const { t } = useT();
  const { profile } = useAuth();
  const year = profile?.year ?? 1;
  const blank: BoardForm = { kind: copy?.kind ?? initialKind, title: copy?.title ?? '', details: copy?.details ?? '', place: copy?.place ?? '', subject: copy?.subject ?? '', when: '', days: String(BOARD_LIMITS.daysDefault) };
  // A half-written post survives closing the dialog (this tab only).
  const [f, setF] = useSessionState<BoardForm>(copy ? 'draft:again:board' : 'draft:new:board', blank, isSameShape(blank), (v) => !!copy || (v.title === '' && v.details === ''));
  const set = (k: keyof BoardForm) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => { if (!busy) onClose(); };   // closing mid-save would drop the typed text if the save then fails
  const meta = kindMeta(f.kind);
  const errors = validateBoardForm(f, year);
  const bad = hasBoardErrors(errors);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (bad) return;
    setBusy(true); setError(null);
    try {
      await onCreate({ kind: f.kind, title: f.title, details: f.details, place: f.place, subject: f.subject, when_at: meta?.time ? fromLocalInput(f.when) : null, days: Number(f.days) });
      setF(blank);
      onClose();
    } catch (err) { setError(friendlyMessage(err)); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={close} title={t('bd.eNew')}>
      <form onSubmit={submit}  noValidate>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
        <SelectField label={t('bd.eType')} value={f.kind} onChange={(e) => setF((p) => ({ ...p, kind: e.target.value as BoardKind }))} error={errors.kind} hint={t(`bh.${f.kind}`)}>
          {BOARD_GROUPS.map((g) => (
            <optgroup key={g.id} label={t(`bgp.${g.id}`)}>
              {BOARD_KINDS.filter((k) => k.group === g.id).map((k) => <option key={k.id} value={k.id}>{t(`bd.k.${k.id}`)}</option>)}
            </optgroup>
          ))}
        </SelectField>
        <TextField label={t('bd.eTitle')} value={f.title} maxLength={BOARD_LIMITS.title[1]} onChange={set('title')} autoFocus required error={f.title ? errors.title : undefined} />
        {meta?.subject && <TextField label={t('bd.eSubject')} value={f.subject} maxLength={BOARD_LIMITS.subject} onChange={set('subject')} required error={f.subject ? errors.subject : undefined} hint={t('bd.eSubjectH')} />}
        <TextField label={t('bd.ePlace')} value={f.place} maxLength={BOARD_LIMITS.place} onChange={set('place')} error={errors.place} hint={t('bd.ePlaceH')} />
        {meta?.time && <TextField label={t('bd.eWhen')} type="datetime-local" value={f.when} onChange={set('when')} error={errors.when} />}
        <TextAreaField label={t('bd.eDetails')} rows={3} value={f.details} maxLength={BOARD_LIMITS.details} onChange={set('details')} error={errors.details}
          hint={`${f.details.length}/${BOARD_LIMITS.details}. ${t('bd.eDetailsH')}`} />
        <TextField label={t('bd.eDays')} inputMode="numeric" value={f.days} onChange={set('days')} error={errors.days} hint={t('bd.eDaysH').replace('{n}', String(BOARD_LIMITS.daysMax))} />
        {meta?.group === 'career' && <p role="note" className="rounded-xl bg-accent/10 p-3 text-[0.8125rem] text-ink" data-testid="career-safety">{t('bh.careerSafe')}</p>}
        {meta?.group === 'rides' && <p role="note" className="rounded-xl bg-accent/10 p-3 text-[0.8125rem] text-ink" data-testid="ride-safety">{t('bh.rideSafe')}</p>}
        <p className="px-1 text-[0.8125rem] text-muted">{t('bd.eRead')}</p>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={close}>{t('bd.cancel')}</Button>
          <Button type="submit" loading={busy} disabled={bad}>{t('bd.ePost')}</Button>
        </div>
        </fieldset>
      </form>
    </Modal>
  );
}
