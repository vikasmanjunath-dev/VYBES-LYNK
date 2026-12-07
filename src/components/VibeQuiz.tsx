import type { Key } from '../lib/i18n';
import { useT } from '../hooks/useT';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { QUIZ, quizArchetype, quizResult } from '../lib/vibeQuiz';
import type { VibeResult } from '../lib/types';
import { VibeArchetype } from './VibeArchetype';
import { Button } from './ui/Button';

/** 12 tap-to-answer questions that fill vibes and interests and give an archetype. Existing choices are kept first; the person can edit everything in Profile afterwards. */
export function VibeQuiz({ onDone }: { onDone?: () => void }) {
  const { profile, setProfile } = useAuth();
  const { toast } = useToast();
  const { t } = useT();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VibeResult | null>(null);
  const q = QUIZ[step]!;

  async function finish(all: Record<string, number>) {
    if (!profile) return;
    setBusy(true);
    try {
      const r = quizResult(all, { vibes: profile.vibes, interests: profile.interests });
      setProfile(await api.profiles.update({ vibes: r.vibes, interests: r.interests }));
      const a = quizArchetype(all);
      if (a) {
        await api.vibeResult.save(a.top, a.runnerUp);
        setResult({ top_vibe: a.top, runner_up: a.runnerUp, taken_at: new Date().toISOString() });
        setBusy(false);
      } else onDone?.();
      toast({ title: t('vq.done'), tone: 'success' });
    } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); setBusy(false); }
  }
  function pick(i: number) {
    const next = { ...answers, [q.id]: i };
    setAnswers(next);
    if (step + 1 < QUIZ.length) setStep(step + 1); else void finish(next);
  }

  if (result) {
    return (
      <div className="card space-y-3 p-4" role="group" aria-label={t('vq.yours')} data-testid="quiz-result">
        <p className="text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{t('vq.youAre')}</p>
        <VibeArchetype result={result} withBlurb />
        <Button full onClick={() => onDone?.()}>{t('vq.ok')}</Button>
      </div>
    );
  }
  return (
    <div className="card space-y-3 p-4" role="group" aria-label={t('vq.title')} data-testid="vibe-quiz">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 font-bold"><Sparkles className="h-5 w-5 text-accent" aria-hidden />{t(`qz.${q.id}.q` as Key)}</p>
        <span className="text-[0.8125rem] text-muted">{step + 1}/{QUIZ.length}</span>
      </div>
      <div className="grid gap-2">
        {q.options.map((o, i) => (
          <Button key={o.label} variant="secondary" full disabled={busy} onClick={() => pick(i)}>{t(`qz.${q.id}.${i}` as Key)}</Button>
        ))}
      </div>
      <div className="flex justify-between">
        <Button size="sm" variant="ghost" disabled={step === 0 || busy} onClick={() => setStep(step - 1)}>{t('vq.back')}</Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => onDone?.()}>{t('vq.skip')}</Button>
      </div>
    </div>
  );
}
