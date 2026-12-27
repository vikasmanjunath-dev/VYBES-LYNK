import { isString, useSessionState } from '../hooks/useSessionState';
import { useState } from 'react';
import { useT } from '../hooks/useT';
import { friendlyMessage } from '../lib/errors';
import { validateTeamupDraft } from '../lib/teamups';
import { TEAMUP_KINDS, TEAMUP_LIMITS, type Teamup, type TeamupDraft, type TeamupKind, type TeamupPatch } from '../lib/types';
import { Button } from './ui/Button';
import { Segmented } from './ui/Chip';
import { SelectField, TextAreaField, TextField } from './ui/Field';
import { Modal } from './ui/Modal';

const DAYS = [7, 14, 30] as const;

/** Create a post (no `post`) or edit one: the author can change the details and the number of places only. */
export function TeamupEditor({ open, onClose, post, copy, onCreate, onSave }: {
  open: boolean; onClose: () => void; post?: Teamup;
  /** A finished post to start a new one from. */
  copy?: Teamup;
  onCreate?: (d: TeamupDraft) => Promise<void>; onSave?: (p: TeamupPatch) => Promise<void>;
}) {
  const editing = !!post;
  const { t } = useT();
  const base = post ?? copy;
  const [kind, setKind] = useState<TeamupKind>(base?.kind ?? 'study');
  const [title, setTitle] = useSessionState(post ? 'draft:edit:teamup' : copy ? 'draft:again:teamup:title' : 'draft:new:teamup:title', base?.title ?? '', isString, (v) => !!base || v === '');
  const [subject, setSubject] = useSessionState(post ? 'draft:edit:teamup' : copy ? 'draft:again:teamup:subject' : 'draft:new:teamup:subject', base?.subject ?? '', isString, (v) => !!base || v === '');
  const [details, setDetails] = useSessionState(post ? 'draft:edit:teamup' : copy ? 'draft:again:teamup:details' : 'draft:new:teamup:details', base?.details ?? '', isString, (v) => !!base || v === '');
  const [slots, setSlots] = useState(base?.slots ?? 2);
  const [days, setDays] = useState<number>(TEAMUP_LIMITS.daysDefault);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => { if (!busy) onClose(); };   // closing mid-save would drop the typed text if the save then fails
  const errors = validateTeamupDraft({ title, details, subject, slots });
  const minSlots = Math.max(post?.accepted_count ?? 1, 1);
  const bad = editing ? !!errors.details || slots < minSlots : !!errors.title || !!errors.details || !!errors.subject || !!errors.slots;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (bad) return;
    setBusy(true); setError(null);
    try {
      if (editing) await onSave?.({ details, slots });
      else { await onCreate?.({ kind, title, details, subject, slots, days }); setTitle(''); setSubject(''); setDetails(''); }
      onClose();
    } catch (err) { setError(friendlyMessage(err)); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={close} title={t(editing ? 'ed.editPost' : 'ed.newTeam')}>
      <form onSubmit={submit}  noValidate>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
        {!editing && (
          <>
            <Segmented<TeamupKind> label={t('ed.looking')} value={kind} onChange={setKind} options={TEAMUP_KINDS.map((k) => ({ value: k.id, label: t(`cd.kind.${k.id}`) }))} />
            <TextField label={t('bd.eTitle')} value={title} maxLength={TEAMUP_LIMITS.title[1]} onChange={(e) => setTitle(e.target.value)} autoFocus required
              error={title ? errors.title : undefined} hint={t('ed.titleH')} />
            <TextField label={t('st.subject')} value={subject} maxLength={TEAMUP_LIMITS.subject} onChange={(e) => setSubject(e.target.value)} error={errors.subject} />
          </>
        )}
        <TextAreaField label={t('ed.details')} rows={3} value={details} maxLength={TEAMUP_LIMITS.details} onChange={(e) => setDetails(e.target.value)}
          error={errors.details} hint={`${details.length}/${TEAMUP_LIMITS.details}. ${t('ed.detailsH')}`} />
        <div className="grid grid-cols-2 gap-3">
          <SelectField label={t('ed.wanted')} value={slots} onChange={(e) => setSlots(Number(e.target.value))} hint={editing ? t('ed.atLeast').replace('{n}', String(minSlots)) : undefined}>
            {Array.from({ length: TEAMUP_LIMITS.slotsMax }, (_, i) => i + 1).filter((n) => !editing || n >= minSlots).map((n) => <option key={n} value={n}>{n}</option>)}
          </SelectField>
          {!editing && (
            <SelectField label={t('ed.stays')} value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {DAYS.map((d) => <option key={d} value={d}>{t('ed.days').replace('{n}', String(d))}</option>)}
            </SelectField>
          )}
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={close}>{t('bd.cancel')}</Button>
          <Button type="submit" loading={busy} disabled={bad}>{t(editing ? 'ed.save' : 'bd.ePost')}</Button>
        </div>
        </fieldset>
      </form>
    </Modal>
  );
}
