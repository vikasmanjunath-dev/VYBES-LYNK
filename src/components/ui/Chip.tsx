import clsx from 'clsx';
import { useId, type ReactNode } from 'react';
import { m, SPRING_SNAPPY } from '../../lib/motion';

export function Chip({ children, tone = 'default', className }: { children: ReactNode; tone?: 'default' | 'accent' | 'vibe'; className?: string }) {
  return (
    <span
      className={clsx(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-[3px] text-[0.8125rem] font-medium',
        tone === 'default' && 'bg-[rgb(var(--fill)/0.14)] text-muted',
        tone === 'accent' && 'bg-accent/12 text-accent',
        tone === 'vibe' && 'bg-pink/12 text-pink',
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
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: ReadonlyArray<{ value: T; label: string }>; label: string }) {
  const gid = useId();
  return (
    <div role="radiogroup" aria-label={label} className="flex h-8 rounded-[9px] bg-[rgb(var(--fill)/var(--fill-a))] p-[2px]">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={clsx(
              'hit44 relative h-[28px] min-w-0 flex-1 whitespace-nowrap rounded-[7px] px-1.5 text-[0.8125rem] font-semibold min-[400px]:px-3 min-[400px]:text-[0.875rem]',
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
