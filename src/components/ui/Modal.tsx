import clsx from 'clsx';
import { useT } from '../../hooks/useT';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** "sheet" slides up from the bottom on phones. */
  variant?: 'dialog' | 'sheet';
  hideTitle?: boolean;
  noBackdropClose?: boolean;
}

/** Open dialogs freeze the page behind them (nested ones count), so a swipe or wheel cannot scroll it. */
let locks = 0;
const lockScroll = () => { if (locks++ === 0) document.documentElement.classList.add('vl-lock'); };
const unlockScroll = () => { if (--locks <= 0) { locks = 0; document.documentElement.classList.remove('vl-lock'); } };

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Accessible modal: role=dialog, Esc to close, focus moves in and is trapped, focus returns on close. */
export function Modal({ open, onClose, title, children, variant = 'dialog', hideTitle, noBackdropClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const { t } = useT();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const node = ref.current;
    // a form opens on its first field in reading order (a list or a tick box counts), not on the close button
    const first = node?.querySelector<HTMLElement>('[data-autofocus]')
      ?? node?.querySelector<HTMLElement>('input:not([type=file]):not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled])')
      ?? node?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      // with two dialogs stacked, the keys belong to the one on top
      const stack = document.querySelectorAll('[aria-modal="true"]');
      if (stack[stack.length - 1] !== node) return;
      if (e.key === 'Escape') { e.stopImmediatePropagation(); onCloseRef.current(); return; }
      if (e.key !== 'Tab' || !node) return;
      const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!items.length) return;
      const a = items[0]!, z = items[items.length - 1]!;
      // a focused button that turns busy or goes away drops focus on the page behind: bring it back
      if (!node.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? z : a).focus(); }
      else if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener('keydown', onKey);
    lockScroll();
    return () => { unlockScroll(); document.removeEventListener('keydown', onKey); previous?.focus?.(); };
  }, [open]);

  if (!open) return null;
  const sheet = variant === 'sheet';
  return (
    <div className={clsx('fixed inset-0 z-[2000] flex justify-center', sheet ? 'items-end md:items-center' : 'items-end sm:items-center')}>
      <div className="absolute inset-0 animate-fade-in bg-black/40 backdrop-blur-[3px]" onClick={noBackdropClose ? undefined : onClose} aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={hideTitle ? undefined : titleId}
        aria-label={hideTitle ? title : undefined}
        className={clsx(
          'glass relative max-h-[90dvh] w-full break-words max-w-md overflow-y-auto overscroll-contain px-5 pb-5 pt-2 shadow-sheet safe-bottom',
          'rounded-t-[28px] sm:rounded-b-[28px] md:max-w-lg',
          sheet ? 'animate-sheet-up md:animate-pop' : 'animate-pop',
        )}
      >
        <div aria-hidden className="mx-auto mb-2 h-[5px] w-9 rounded-full bg-[rgb(var(--fill)/0.35)]" />
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id={titleId} className={clsx('min-w-0 pt-1 text-[1.375rem] font-bold leading-tight tracking-tight', hideTitle && 'sr-only')}>{title}</h2>
          <button type="button" onClick={onClose} aria-label={t('ui.close')} className="hit44 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[rgb(var(--fill)/0.16)] text-muted transition active:scale-90">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
