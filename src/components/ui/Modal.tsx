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
    const first = node?.querySelector<HTMLElement>('[data-autofocus]') ?? node?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onCloseRef.current(); return; }
      if (e.key !== 'Tab' || !node) return;
      const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!items.length) return;
      const a = items[0]!, z = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previous?.focus?.(); };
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
          'glass relative max-h-[90dvh] w-full max-w-md overflow-y-auto px-5 pb-5 pt-2 shadow-sheet safe-bottom',
          'rounded-t-[28px] sm:rounded-b-[28px] md:max-w-lg',
          sheet ? 'animate-sheet-up md:animate-pop' : 'animate-pop',
        )}
      >
        <div aria-hidden className="mx-auto mb-2 h-[5px] w-9 rounded-full bg-[rgb(var(--fill)/0.35)]" />
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id={titleId} className={clsx('pt-1 text-[1.375rem] font-bold leading-tight tracking-tight', hideTitle && 'sr-only')}>{title}</h2>
          <button type="button" onClick={onClose} aria-label={t('ui.close')} className="hit44 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[rgb(var(--fill)/0.16)] text-muted transition active:scale-90">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
