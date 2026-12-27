import { MoreHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { useT } from '../hooks/useT';

/**
 * A chat bubble that opens the message actions. With a photo the bubble cannot be one button, because the photo is a
 * button itself: the photo stands alone and a full-width row under it (caption, time, "⋯") opens the actions.
 */
export function MessageBubble({ linked, photo, className, open, onToggle, children }: { linked?: boolean; photo: ReactNode; className: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  const { t } = useT();
  // a link cannot sit inside a button: the text stands alone and a row under it opens the actions
  if (linked) return (
    <div className={className}>
      {photo}
      <div>{children}</div>
      <button type="button" aria-expanded={open} aria-label={t('gc.actions')} onClick={onToggle} className="flex min-h-11 w-full items-center justify-end">
        <MoreHorizontal className="h-5 w-5" aria-hidden />
      </button>
    </div>
  );
  if (!photo) return <button type="button" aria-expanded={open} onClick={onToggle} className={className}>{children}</button>;
  return (
    <div className={className}>
      {photo}
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
        <span className="min-w-0 flex-1">{children}</span>
        <MoreHorizontal className="h-5 w-5 shrink-0" aria-hidden />
      </button>
    </div>
  );
}

/** An action that closes the message's action bar and opens a dialog would leave focus nowhere on close: give it back to the message first. */
export const focusBubble = (from: HTMLElement) => from.closest('li')?.querySelector<HTMLElement>('button[aria-expanded]')?.focus();
