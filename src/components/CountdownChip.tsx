import { useMinuteTick } from '../hooks/useMinuteTick';
import { useT } from '../hooks/useT';
import { startsIn } from '../lib/startsIn';
import { Chip } from './ui/Chip';

export function CountdownChip({ at }: { at: string }) {
  const { t } = useT();
  useMinuteTick();
  const text = startsIn(at, t);
  return text ? <Chip tone="accent">{text}</Chip> : null;
}
