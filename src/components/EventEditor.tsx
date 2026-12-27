import { isSameShape, useSessionState } from '../hooks/useSessionState';
import { useState } from 'react';
import { useT } from '../hooks/useT';
import { friendlyMessage } from '../lib/errors';
import { fromLocalInput, hasErrors, toLocalInput, validateEventForm, type EventForm } from '../lib/events';
import { EVENT_CATEGORIES, EVENT_LIMITS, type CampusEvent, type EventCategory, type EventDraft, type EventPatch } from '../lib/types';
import { Button } from './ui/Button';
import { SelectField, TextAreaField, TextField } from './ui/Field';
import { Modal } from './ui/Modal';

/** Create an event (no `event`) or edit one: the host can change everything except the title and category. */
export function EventEditor({ open, onClose, event, copy, onCreate, onSave }: {
  open: boolean; onClose: () => void; event?: CampusEvent;
  /** An old event to start a new one from: everything but its date and time. */
  copy?: CampusEvent;
  onCreate?: (d: EventDraft) => Promise<void>; onSave?: (p: EventPatch) => Promise<void>;
}) {
  const editing = !!event;
  const { t } = useT();
  const base = event ?? copy;
  const [category, setCategory] = useState<EventCategory>(base?.category ?? 'social');
  const initial: EventForm = {
    title: base?.title ?? '', venue: base?.venue ?? '', description: base?.description ?? '', starts: toLocalInput(event?.starts_at),
    ends: toLocalInput(event?.ends_at), capacity: base?.capacity ? String(base.capacity) : '',
  };
  // A half-written new event survives closing the dialog (this tab only); edits always start from the saved event.
  const [f, setF] = useSessionState<EventForm>(event ? 'draft:edit:event' : copy ? 'draft:again:event' : 'draft:new:event', initial, isSameShape(initial), (v) => !!base || (v.title === '' && v.description === ''));
  const set = (k: keyof EventForm) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => { if (!busy) onClose(); };   // closing mid-save would drop the typed text if the save then fails
  const errors = validateEventForm(f, Date.now(), event?.going_count ?? 0, event?.starts_at);
  if (editing) delete errors.title;
  const bad = hasErrors(errors);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (bad) return;
    const starts = fromLocalInput(f.starts);
    if (!starts) return;
    const ends = fromLocalInput(f.ends);
    const capacity = f.capacity.trim() ? Number(f.capacity) : null;
    setBusy(true); setError(null);
    try {
      if (editing) await onSave?.({ description: f.description, venue: f.venue, starts_at: starts, ends_at: ends, capacity });
      else { await onCreate?.({ title: f.title, category, starts_at: starts, ends_at: ends, venue: f.venue, description: f.description, capacity }); setF(initial); }
      onClose();
    } catch (err) { setError(friendlyMessage(err)); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={close} title={t(editing ? 'ee.edit' : 'ee.new')}>
      <form onSubmit={submit}  noValidate>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
        {!editing && (
          <>
            <TextField label={t('bd.eTitle')} value={f.title} maxLength={EVENT_LIMITS.title[1]} onChange={set('title')} autoFocus required error={f.title ? errors.title : undefined}
              hint={t('ee.titleH')} />
            <SelectField label={t('ev.category')} value={category} onChange={(e) => setCategory(e.target.value as EventCategory)}>
              {EVENT_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{t(`cd.cat.${c.id}`)}</option>)}
            </SelectField>
          </>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField label={t('ee.starts')} type="datetime-local" value={f.starts} onChange={set('starts')} required error={f.starts ? errors.starts : undefined} />
          <TextField label={t('ee.ends')} type="datetime-local" value={f.ends} onChange={set('ends')} error={errors.ends} />
        </div>
        <TextField label={t('ee.venue')} value={f.venue} maxLength={EVENT_LIMITS.venue} onChange={set('venue')} error={errors.venue} hint={t('ee.venueH')} />
        <TextAreaField label={t('ed.details')} rows={3} value={f.description} maxLength={EVENT_LIMITS.description} onChange={set('description')} error={errors.description}
          hint={`${f.description.length}/${EVENT_LIMITS.description}. ${t('ee.detailsH')}`} />
        <TextField label={t('ee.capacity')} inputMode="numeric" value={f.capacity} onChange={set('capacity')} error={errors.capacity}
          hint={editing && event.going_count ? t('ee.already').replace('{n}', String(event.going_count)) : t('ee.noLimit')} />
        <p className="px-1 text-[0.8125rem] text-muted">{t('ee.visible')}</p>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={close}>{t('bd.cancel')}</Button>
          <Button type="submit" loading={busy} disabled={bad}>{t(editing ? 'ed.save' : 'ee.post')}</Button>
        </div>
        </fieldset>
      </form>
    </Modal>
  );
}
