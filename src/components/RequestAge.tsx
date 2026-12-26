import { useMinuteTick } from '../hooks/useMinuteTick';
import { useT } from '../hooks/useT';
import { waitingDays } from '../lib/requestAge';

/** "Waiting Nd for your answer" from one day on; re-checks every minute so a page left open stays true. */
export function RequestAge({ sentAt }: { sentAt: string }) {
  const { t } = useT();
  useMinuteTick();
  const n = waitingDays(sentAt);
  if (n === null) return null;
  return <time dateTime={sentAt} className="block text-[0.8125rem] font-semibold text-muted" data-testid="request-age">{t('dh.waiting').replace('{n}', String(n))}</time>;
}
