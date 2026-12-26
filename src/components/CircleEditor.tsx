import { useState } from 'react';
import { useT } from '../hooks/useT';
import { friendlyMessage } from '../lib/errors';
import { CIRCLE_LIMITS, CIRCLE_TOPICS, type Circle, type CircleDraft, type CirclePatch, type CircleTopic } from '../lib/types';
import { fromLocalInput, meetWindow, toLocalInput, validateCircleDraft } from '../lib/circles';
import { Button } from './ui/Button';
import { SelectField, TextAreaField, TextField } from './ui/Field';
import { Modal } from './ui/Modal';

/** Create a circle (no `circle`) or edit one (owner: all fields; moderator: everything except the topic). */
export function CircleEditor({ open, onClose, circle, onCreate, onSave }: {
  open: boolean; onClose: () => void; circle?: Circle;
  onCreate?: (d: CircleDraft) => Promise<void>; onSave?: (p: CirclePatch) => Promise<void>;
}) {
  const editing = !!circle;
  const { t } = useT();
  const [name, setName] = useState(circle?.name ?? '');
  const [topic, setTopic] = useState<CircleTopic>(circle?.topic ?? 'other');
  const [description, setDescription] = useState(circle?.description ?? '');
  const [meetAt, setMeetAt] = useState(toLocalInput(circle?.meet_at ?? null));
  const [meetNote, setMeetNote] = useState(circle?.meet_note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => { if (!busy) onClose(); };   // closing mid-save would drop the typed text if the save then fails
  const errors = editing ? {} : validateCircleDraft({ name, description, topic });
  const win = meetWindow();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (errors.name || errors.description) return;
    setBusy(true); setError(null);
    try {
      if (editing) await onSave?.({ description, topic, meet_at: fromLocalInput(meetAt), meet_note: meetNote.trim() || null });
      else await onCreate?.({ name, description, topic });
      onClose();
    } catch (err) { setError(friendlyMessage(err)); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={close} title={t(editing ? 'ed.editCircle' : 'ed.newCircle')}>
      <form onSubmit={submit}  noValidate>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
        {!editing && (
          <TextField label={t('ed.name')} value={name} maxLength={CIRCLE_LIMITS.name[1]} onChange={(e) => setName(e.target.value)}
            error={name ? errors.name : undefined} hint={t('ed.nameH')} autoFocus required />
        )}
        <SelectField label={t('ct.topic')} value={topic} disabled={editing && circle?.my_role !== 'owner'} onChange={(e) => setTopic(e.target.value as CircleTopic)}>
          {CIRCLE_TOPICS.map((x) => <option key={x.id} value={x.id}>{t(`cd.topic.${x.id}`)}</option>)}
        </SelectField>
        <TextAreaField label={t('ed.about')} rows={3} value={description} maxLength={CIRCLE_LIMITS.description} onChange={(e) => setDescription(e.target.value)}
          error={errors.description} hint={`${description.length}/${CIRCLE_LIMITS.description}`} />
        {editing && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField label={t('ed.meet')} type="datetime-local" value={meetAt} min={win.min} max={win.max} onChange={(e) => setMeetAt(e.target.value)} />
            <TextField label={t('ed.where')} value={meetNote} maxLength={CIRCLE_LIMITS.meetNote} onChange={(e) => setMeetNote(e.target.value)} />
          </div>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={close}>{t('bd.cancel')}</Button>
          <Button type="submit" loading={busy} disabled={!editing && (!name.trim() || !!errors.name || !!errors.description)}>{t(editing ? 'ed.save' : 'ed.create')}</Button>
        </div>
        </fieldset>
      </form>
    </Modal>
  );
}
