import { useMinuteTick } from '../hooks/useMinuteTick';
import { useT } from '../hooks/useT';
import { isRecent } from '../lib/newConnection';
import { Chip } from './ui/Chip';

/** "New" for something posted in the last `hours` hours; drops off by itself on a page left open. */
export function NewTag({ at, hours, show = true }: { at: string; hours: number; show?: boolean }) {
  const { t } = useT();
  useMinuteTick();
  if (!show || !isRecent(at, hours)) return null;
  return <span data-testid="new-tag"><Chip tone="vibe">{t('nt.new')}</Chip></span>;
}
