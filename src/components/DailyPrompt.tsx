import { useMinuteTick } from '../hooks/useMinuteTick';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { MAX_INTERESTS } from '../config/options';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSingleFlight } from '../hooks/useSingleFlight';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { promptFor } from '../lib/dailyPrompt';
import { friendlyMessage } from '../lib/errors';
import { Button } from './ui/Button';

const keyFor = (userId: string) => `vl-prompt-answered:${userId}`; // per person: phones get shared

/** One light question a day. Answering adds that interest to your profile, which improves your suggestions. */
export function DailyPrompt() {
  const { profile, setProfile } = useAuth();
  const { toast } = useToast();
  const once = useSingleFlight();
  const { t } = useT();
  const p = promptFor();
  useMinuteTick();   // a dashboard left open past midnight moves to the new day's question
  const today = new Date().toDateString();
  const KEY = keyFor(profile?.id ?? '');
  const [doneOn, setDoneOn] = useState(() => { try { return localStorage.getItem(KEY); } catch { return null; } });
  const done = doneOn === today;
  if (!profile) return null;

  async function pick(interest: string) {
    try {
      if (!profile!.interests.includes(interest) && profile!.interests.length < MAX_INTERESTS) setProfile(await api.profiles.update({ interests: [...profile!.interests, interest] }));
      try { localStorage.setItem(KEY, today); } catch { /* ignore */ }
      setDoneOn(today);
    } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
  }
  return (
    <section className="card mt-4 p-4" aria-label={t('dp.title')} data-testid="daily-prompt">
      <p className="text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{t('dp.title')}</p>
      <p className="mt-1 font-bold">{t(`dp.${p.id}q`)}</p>
      {done ? <p className="mt-2 text-sm text-muted">{t('dp.noted')} <Link to="/find?tab=foryou" className="font-bold text-accent hover:underline">{t('dp.see')}</Link></p> : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => void once(() => pick(p.a.interest))}>{t(`dp.${p.id}a`)}</Button>
          <Button size="sm" onClick={() => void once(() => pick(p.b.interest))}>{t(`dp.${p.id}b`)}</Button>
        </div>
      )}
    </section>
  );
}
