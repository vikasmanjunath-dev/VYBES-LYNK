import { useT } from '../hooks/useT';
import { dayMark } from '../lib/dayLabel';

export function DayMark({ at, previous }: { at: string; previous: string | undefined }) {
  const { t } = useT();
  const label = dayMark(at, previous, { today: t('chat.today'), yesterday: t('chat.yesterday') });
  return label ? <p data-testid="day-mark" className="self-center py-1 text-[0.75rem] font-semibold text-muted">{label}</p> : null;
}
