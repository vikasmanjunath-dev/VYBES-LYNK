import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSingleFlight } from '../hooks/useSingleFlight';
import { useT } from '../hooks/useT';
import { composeMeetupMessage, composeSafeMessage, MEETUP_DAILY_LIMIT, MEETUP_WINDOWS, meetupProblem, noteShare, sharesToday } from '../lib/meetup';
import { Button } from './ui/Button';
import { Segmented } from './ui/Chip';
import { TextField } from './ui/Field';
import { Modal } from './ui/Modal';

/** Composes a safety note for the student to send themselves. Nothing is stored or sent from here. */
export function MeetupShare({ otherName, onClose }: { otherName: string; onClose: () => void }) {
  const { userId } = useAuth();
  const { toast } = useToast();
  const { t } = useT();
  const once = useSingleFlight(); // a double tap must not use up two of the day's notes
  const [place, setPlace] = useState('');
  const [mins, setMins] = useState('120');
  const [touched, setTouched] = useState(false);
  const problem = meetupProblem(place);
  const left = MEETUP_DAILY_LIMIT - sharesToday(userId ?? '');
  const text = problem ? '' : composeMeetupMessage({ otherName, place, windowMins: Number(mins) });

  async function send(msg: string, counts: boolean) {
    if (counts) { if (left <= 0) { toast({ title: t('mu.limit'), tone: 'info' }); return; } noteShare(userId ?? ''); }
    try {
      if (typeof navigator.share === 'function') { await navigator.share({ text: msg }); return; }
      await navigator.clipboard.writeText(msg); toast({ title: t('mu.copied'), tone: 'success' });
    } catch (e) {
      if ((e as { name?: string }).name === 'AbortError') return;
      try { await navigator.clipboard.writeText(msg); toast({ title: t('mu.copied'), tone: 'success' }); }
      catch { toast({ title: t('mu.fail'), tone: 'info' }); }
    }
  }

  return (
    <Modal open onClose={onClose} title={t('mu.title')}>
      <div className="space-y-3">
        <p className="text-sm text-muted">{t('mu.intro')} {t('mu.note')}</p>
        <TextField label={t('mu.where')} maxLength={80} value={place} onChange={(e) => setPlace(e.target.value)} onBlur={() => setTouched(true)}
          error={touched && problem ? t(problem === 'place_short' ? 'mu.eShort' : problem === 'place_long' ? 'mu.eLong' : 'mu.eContact') : undefined} hint={t('mu.whereHint')} data-autofocus />
        <div>
          <p className="mb-1 text-sm font-semibold">{t('mu.by')}</p>
          <Segmented label={t('mu.by')} value={mins} onChange={setMins} options={MEETUP_WINDOWS.map((w) => ({ value: String(w.mins), label: t(`mu.w${w.mins}`) }))} />
        </div>
        <div>
          <p className="mb-1 text-sm font-semibold">{t('mu.yours')}</p>
          <p className="min-h-[5rem] whitespace-pre-line rounded-xl bg-[rgb(var(--fill)/var(--fill-a))] p-3 text-[0.9375rem]" data-testid="meetup-preview">{text || t('mu.fill')}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={() => void once(() => send(composeSafeMessage(), false))}>{t('mu.safe')}</Button>
          <Button disabled={!!problem} onClick={() => void once(() => send(text, true))}><ShieldCheck className="h-4 w-4" aria-hidden /> {t('mu.share')}</Button>
        </div>
      </div>
    </Modal>
  );
}
