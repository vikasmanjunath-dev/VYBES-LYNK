import clsx from 'clsx';
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { m, SPRING_SNAPPY } from '../../lib/motion';

export function Chip({ children, tone = 'default', className }: { children: ReactNode; tone?: 'default' | 'accent' | 'vibe' | 'danger'; className?: string }) {
  return (
    <span
      className={clsx(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-[3px] text-[0.8125rem] font-medium',
        tone === 'default' && 'bg-[rgb(var(--fill)/0.14)] text-muted',
        tone === 'accent' && 'bg-accent/12 text-accent',
        tone === 'vibe' && 'bg-pink/12 text-pink',
        tone === 'danger' && 'bg-danger/[0.08] text-danger',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ToggleChip({ selected, onClick, children, disabled, className }: { selected: boolean; onClick: () => void; children: ReactNode; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        'hit44 inline-flex h-8 shrink-0 items-center rounded-full px-4 text-[0.9375rem] font-medium transition duration-200 active:scale-95',
        selected ? 'bg-grad text-white' : 'bg-[rgb(var(--fill)/0.14)] text-ink hover:bg-[rgb(var(--fill)/0.2)]',
        disabled && !selected && 'opacity-50',
        className,
      )}
    >
      {children}
    </button>
  );
}

/** iOS segmented control. Options are mutually exclusive; the active segment is a raised white pill. */
export function Segmented<T extends string>({ value, onChange, options, label, scroll }: { value: T; onChange: (v: T) => void; options: ReadonlyArray<{ value: T; label: string }>; label: string;
  /** Too many options to share the width equally: segments are sized by their label and the row scrolls sideways if needed. */
  scroll?: boolean }) {
  const gid = useId();
  const row = useRef<HTMLDivElement>(null);
  // a scrolling row must open with the current choice on screen (without scrolling the page itself)
  useEffect(() => {
    const box = row.current;
    const on = box?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!scroll || !box || !on) return;
    const b = box.getBoundingClientRect(); const o = on.getBoundingClientRect();
    if (o.left < b.left) box.scrollLeft -= b.left - o.left;
    else if (o.right > b.right) box.scrollLeft += o.right - b.right;
  }, [scroll, value]);
  // radio-group keyboard pattern: one tab stop, arrows move and select
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = options.findIndex((o) => o.value === value);
    const next = (i + step + options.length) % options.length;
    onChange(options[next]!.value);
    row.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  };
  return (
    <div ref={row} onKeyDown={onKey} role="radiogroup" aria-label={label} className={clsx('flex rounded-[9px] bg-[rgb(var(--fill)/var(--fill-a))] p-[2px]', scroll ? 'h-12 overflow-x-auto scrollbar-none' : 'h-8')}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (i === 0 && !options.some((x) => x.value === value)) ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={clsx(
              'hit44 relative whitespace-nowrap rounded-[7px] px-1.5 text-[0.8125rem] font-semibold',
              scroll ? 'h-11 flex-auto shrink-0' : 'h-[28px] min-w-0 flex-1 min-[400px]:px-3 min-[400px]:text-[0.875rem]',
              on ? 'text-ink' : 'text-ink/80',
            )}
          >
            {on && (
              <m.span layoutId={`seg-${gid}`} transition={SPRING_SNAPPY} className="absolute inset-0 rounded-[7px] bg-surface shadow-[0_3px_8px_rgb(0_0_0/0.12),0_0.5px_1px_rgb(0_0_0/0.14)] dark:bg-[rgb(var(--fill)/0.45)]" />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
