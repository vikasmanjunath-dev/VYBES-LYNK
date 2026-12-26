import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useT } from '../hooks/useT';
import { isString, useSessionState } from '../hooks/useSessionState';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { CONFESSION_NOTE, MOOD_BG } from '../lib/feed';
import { STORY_MOODS, type FeedKind, type StoryMood } from '../lib/types';
import { Button } from './ui/Button';
import { ToggleChip } from './ui/Chip';
import { SelectField, TextAreaField, TextField } from './ui/Field';
import { Modal } from './ui/Modal';

/** One dialog for the three kinds of feed post. */
export function FeedComposer({ kind, onClose, onPosted }: { kind: FeedKind; onClose: () => void; onPosted: (kind: FeedKind) => void }) {
  const { toast } = useToast();
  const { t } = useT();
  // A confession is never kept on the device; stories and poll questions survive closing the dialog (this tab only).
  const [body, setBody] = useSessionState(`draft:feed:${kind}`, '', isString, (v) => v === '' || kind === 'confession');
  const [mood, setMood] = useState<StoryMood>('ocean');
  const [options, setOptions] = useState(['', '']);
  const [days, setDays] = useState<'1' | '3' | '7'>('1');
  const [busy, setBusy] = useState(false);
  const max = kind === 'story' ? 200 : kind === 'poll' ? 120 : 400;
  const min = kind === 'confession' ? 10 : kind === 'poll' ? 5 : 1;
  const opts = options.map((o) => o.trim()).filter(Boolean);
  const ready = body.trim().length >= min && (kind !== 'poll' || opts.length >= 2);

  async function send() {
    setBusy(true);
    try {
      await api.feed.post({ kind, body, mood: kind === 'story' ? mood : undefined, options: kind === 'poll' ? opts : undefined, days: kind === 'poll' ? Number(days) as 1 | 3 | 7 : undefined });
      toast({ title: kind === 'confession' ? t('fd.checkT') : t('bd.posted'), body: kind === 'confession' ? t('fd.checkB') : undefined, tone: 'success' });
      setBody('');
      onPosted(kind); onClose();
    } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); setBusy(false); }
  }

  return (
    <Modal open onClose={() => !busy && onClose()} title={t(`fd.t.${kind}`)}>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        <TextAreaField label={t(`fd.q.${kind}`)} rows={kind === 'poll' ? 2 : 4} maxLength={max}
          value={body} onChange={(e) => setBody(e.target.value)} hint={`${body.length}/${max}. ${t('bh.noContact')}`} data-autofocus />
        {kind === 'story' && (
          <>
            <div role="group" aria-label={t('fd.colour')} className="flex flex-wrap gap-2">
              {STORY_MOODS.map((k) => <ToggleChip key={k} selected={mood === k} onClick={() => setMood(k)}>{t(`mood.${k}`)}</ToggleChip>)}
            </div>
            <div className="rounded-xl px-4 py-6 text-center" style={{ background: MOOD_BG[mood] }} aria-label={t('fd.preview')}><p className="whitespace-pre-line text-lg font-bold text-white">{body.trim() || t('fd.yourStory')}</p></div>
            <p className="text-[0.8125rem] text-muted">{t('fd.gone')}</p>
          </>
        )}
        {kind === 'poll' && (
          <>
            {options.map((o, i) => (
              <div key={i} className="flex items-end gap-2">
                <div className="flex-1"><TextField label={t('fd.option').replace('{n}', String(i + 1))} maxLength={40} value={o} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} /></div>
                {options.length > 2 && <Button variant="ghost" aria-label={t('fd.rmOption').replace('{n}', String(i + 1))} icon={<X className="h-4 w-4" aria-hidden />} onClick={() => setOptions(options.filter((_, j) => j !== i))} />}
              </div>
            ))}
            {options.length < 4 && <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setOptions([...options, ''])}>{t('fd.addOption')}</Button>}
            <SelectField label={t('fd.openFor')} value={days} onChange={(e) => setDays(e.target.value as '1' | '3' | '7')}>
              <option value="1">{t('fd.d1')}</option><option value="3">{t('fd.d3')}</option><option value="7">{t('fd.d7')}</option>
            </SelectField>
          </>
        )}
        {kind === 'confession' && <p className="rounded-xl bg-[rgb(var(--fill)/0.12)] p-3 text-[0.8125rem]" data-testid="confession-note">{CONFESSION_NOTE}</p>}
      </fieldset>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={busy}>{t('bd.cancel')}</Button>
        <Button loading={busy} disabled={!ready} onClick={() => void send()}>{kind === 'confession' ? t('fd.check') : t('bd.ePost')}</Button>
      </div>
    </Modal>
  );
}
