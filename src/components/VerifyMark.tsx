import { BadgeCheck, CircleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useT } from '../hooks/useT';
import { cachedLevel, lookupLevel } from '../lib/verifyCache';
import type { VerificationLevel } from '../lib/types';

/**
 * Small mark next to a person's name: a red "!" while nothing proves they are a student here, a check once something does.
 * It never hides or blocks anything, it only tells the viewer. Renders nothing until the answer is known.
 */
export function VerifyMark({ id, level: given, className = '' }: { id: string; level?: VerificationLevel; className?: string }) {
  const { t } = useT();
  const [level, setLevel] = useState<VerificationLevel | null>(given ?? cachedLevel(id));
  useEffect(() => {
    if (given) { setLevel(given); return; }
    let live = true;
    void lookupLevel(id).then((l) => { if (live) setLevel(l); });
    return () => { live = false; };
  }, [id, given]);

  if (!level) return null;
  if (level === 'none') {
    return (
      <span role="img" aria-label={t('vm.no')} title={t('vm.no')} data-testid="unverified-mark"
        className={`inline-flex shrink-0 align-middle text-danger ${className}`}>
        <CircleAlert className="h-4 w-4" aria-hidden />
      </span>
    );
  }
  return (
    <span role="img" aria-label={t('vm.yes')} title={t('vm.yes')} data-testid="verified-mark"
      className={`inline-flex shrink-0 align-middle text-accent ${className}`}>
      <BadgeCheck className="h-4 w-4" aria-hidden />
    </span>
  );
}
