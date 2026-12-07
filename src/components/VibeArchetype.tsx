import { Sparkles } from 'lucide-react';
import { useT } from '../hooks/useT';
import type { Key } from '../lib/i18n';
import { ARCHETYPES } from '../lib/vibeQuiz';
import type { Vibe } from '../config/options';
import type { VibeResult } from '../lib/types';

/** "The Night-Shift Builder": the quiz archetype for a person. Unknown or missing results render nothing. */
export function VibeArchetype({ result, withBlurb }: { result: VibeResult | null | undefined; withBlurb?: boolean }) {
  const { t } = useT();
  const a = result ? ARCHETYPES[result.top_vibe as Vibe] : undefined;
  if (!result || !a) return null;
  const key = `va.${result.top_vibe.replace(' ', '')}`;
  return (
    <div data-testid="archetype">
      <p className="flex items-center gap-1.5 text-[0.9375rem] font-bold text-accent"><Sparkles className="h-4 w-4" aria-hidden />{t(`${key}.n` as Key)}
        {result.runner_up && <span className="font-medium text-muted"> · {t('va.touch').replace('{x}', () => result.runner_up ?? '')}</span>}</p>
      {withBlurb && <p className="mt-1 text-[0.9375rem] text-muted">{t(`${key}.b` as Key)}</p>}
    </div>
  );
}
