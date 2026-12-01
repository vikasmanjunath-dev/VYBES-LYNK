import { X } from 'lucide-react';
import { useT } from '../hooks/useT';
import { Button } from './ui/Button';

/** Filters are remembered between visits, so say when one is on and offer one tap to drop them. */
export function ClearFilters({ active, onClear }: { active: boolean; onClear: () => void }) {
  const { t } = useT();
  if (!active) return null;
  return <Button size="sm" variant="ghost" className="!min-h-11" icon={<X className="h-4 w-4" aria-hidden />} onClick={onClear}>{t('list.clearFilters')}</Button>;
}
