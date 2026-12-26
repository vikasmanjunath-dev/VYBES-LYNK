import { Bookmark, X } from 'lucide-react';
import { useState } from 'react';
import { useAsync } from '../hooks/useAsync';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useSingleFlight } from '../hooks/useSingleFlight';
import { friendlyMessage } from '../lib/errors';
import { describeFilters } from '../lib/filters';
import { SAVED_FILTER_MAX, type PeopleFilters } from '../lib/types';
import { Button } from './ui/Button';
import { TextField } from './ui/Field';
import { Modal } from './ui/Modal';

/** Saved people searches: tap to re-run, x to delete. Synced across devices, max 10. */
export function SavedSearches({ filters, active, onApply }: { filters: PeopleFilters; active: number; onApply: (f: PeopleFilters) => void }) {
  const q = useAsync(() => api.savedFilters.list(), []);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const items = q.data ?? [];
  const { toast } = useToast();
  const once = useSingleFlight();
  const { t } = useT();
  const full = items.length >= SAVED_FILTER_MAX;

  const save = async () => {
    setBusy(true); setErr(null);
    try { await api.savedFilters.save(name.trim(), filters); setOpen(false); q.reload(); }
    catch (e) { setErr(friendlyMessage(e)); } finally { setBusy(false); }
  };
  const remove = (id: string) => once(async () => {
    try { await api.savedFilters.remove(id); } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } finally { q.reload(); }
  });

  if (items.length === 0 && active === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2" data-testid="saved-searches">
      {items.map((s) => (
        <span key={s.id} className="inline-flex items-center overflow-hidden rounded-full border border-line bg-surface text-[0.875rem]">
          <button type="button" className="hit44 px-3 font-semibold hover:text-accent" onClick={() => onApply(s.filters)} aria-label={t('ss.run').replace('{name}', () => s.name)}>{s.name}</button>
          <button type="button" className="hit44 pr-3 text-muted hover:text-danger" onClick={() => void remove(s.id)} aria-label={t('ss.del').replace('{name}', () => s.name)}><X className="h-3.5 w-3.5" aria-hidden /></button>
        </span>
      ))}
      {active > 0 && (
        <Button size="sm" variant="ghost" disabled={full} icon={<Bookmark className="h-4 w-4" aria-hidden />}
          onClick={() => { setName(describeFilters(filters)); setErr(null); setOpen(true); }}>{t(full ? 'ss.saved' : 'ss.save')}</Button>
      )}
      <Modal open={open} onClose={() => { if (!busy) setOpen(false); }} title={t('ss.title')} variant="sheet">
        <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) void save(); }} >
          <fieldset disabled={busy} className="min-w-0 space-y-3">
          <TextField label={t('ss.name')} value={name} maxLength={30} onChange={(e) => setName(e.target.value)} data-autofocus />
          {err && <p role="alert" className="text-[0.875rem] text-danger">{err}</p>}
          <Button type="submit" loading={busy} disabled={!name.trim()} className="w-full">{t('ss.ok')}</Button>
          </fieldset>
        </form>
      </Modal>
    </div>
  );
}
