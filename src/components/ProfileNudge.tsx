import { X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useT } from '../hooks/useT';
import { completeness, dismissNudge, missingSteps, nudgeDismissed } from '../lib/completeness';

/** Dashboard card that points at the next missing profile detail. Gone when complete or dismissed (this device). */
export function ProfileNudge() {
  const { profile, userId } = useAuth();
  const { t } = useT();
  const [gone, setGone] = useState(() => (userId ? nudgeDismissed(userId) : true));
  if (!profile || !userId || gone) return null;
  const steps = missingSteps(profile);
  const next = steps[0];
  if (!next) return null;
  const pct = completeness(profile);
  return (
    <section className="card relative mt-4 p-4" aria-label={t('nudge.title')} data-testid="profile-nudge">
      <button type="button" className="hit44 absolute right-1 top-1 inline-flex items-center justify-center text-muted" aria-label={t('nudge.dismiss')} onClick={() => { dismissNudge(userId); setGone(true); }}><X className="h-4 w-4" aria-hidden /></button>
      <p className="pr-10 text-[0.9375rem] font-semibold">{t('nudge.title')} · {pct}%</p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-accent/12" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t('nudge.title')}><div className="h-full rounded-full bg-grad" style={{ width: `${pct}%` }} /></div>
      <Link to="/profile" className="mt-2 flex min-h-[44px] items-center text-[0.9375rem] font-semibold text-accent">{t(`nudge.${next}`)}</Link>
    </section>
  );
}
