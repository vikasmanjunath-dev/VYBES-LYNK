import clsx from 'clsx';
import { m, SPRING_SNAPPY } from '../../lib/motion';

/** iOS switch: 51 x 31 pt, green when on, white knob with a soft shadow. */
export function Toggle({ checked, onChange, label, disabled, busy }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; busy?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled || busy}
      onClick={() => onChange(!checked)}
      className={clsx(
        'hit44 relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-300 disabled:opacity-60',
        checked ? 'bg-sysgreen' : 'bg-[rgb(var(--fill)/0.32)]',
      )}
    >
      <m.span
        initial={false}
        animate={{ x: checked ? 20 : 0 }}
        transition={SPRING_SNAPPY}
        className={clsx('absolute left-[2px] top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.15),0_1px_1px_rgb(0_0_0/0.16)]', busy && 'animate-pulse')}
      />
    </button>
  );
}
