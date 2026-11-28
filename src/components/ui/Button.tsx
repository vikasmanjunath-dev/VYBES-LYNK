import clsx from 'clsx';
import { Loader2 } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { m, SPRING_SNAPPY } from '../../lib/motion';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
type Size = 'sm' | 'md' | 'lg';

interface Props extends Omit<ComponentProps<typeof m.button>, 'children' | 'ref'> {
  children?: ReactNode;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  full?: boolean;
}

/** iOS button styles: filled, tinted, plain, plus tinted destructive. */
const variants: Record<Variant, string> = {
  primary: 'bg-grad text-white hover:brightness-110',
  secondary: 'bg-accent/12 text-accent hover:ring-1 hover:ring-inset hover:ring-accent/50 active:ring-2 active:ring-inset active:ring-accent',
  ghost: 'text-accent hover:bg-accent/10 active:bg-accent/15',
  danger: 'bg-danger/12 text-danger hover:bg-danger/20 active:bg-danger/25',
  success: 'bg-ok/12 text-ok',
};
const sizes: Record<Size, string> = {
  sm: 'hit44 h-8 px-3.5 text-[0.9375rem] gap-1.5 rounded-full',
  md: 'h-[50px] px-5 text-[1.0625rem] gap-2 rounded-button',
  lg: 'h-[50px] px-6 text-[1.0625rem] gap-2 rounded-button',
};

export function Button({ variant = 'secondary', size = 'md', loading, icon, full, className, children, disabled, type = 'button', ...rest }: Props) {
  return (
    <m.button
      type={type}
      initial={false}
      animate={{ opacity: disabled || loading ? 0.4 : 1 }}   // explicit, so a tap that ends while the button turns busy cannot leave it stuck dimmed
      whileTap={disabled || loading ? undefined : { scale: 0.97, opacity: 0.85 }}
      whileHover={disabled || loading ? undefined : { y: -1 }}
      transition={SPRING_SNAPPY}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={clsx(
        'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-semibold transition-[background-color,box-shadow,filter] duration-200 ease-out hover:shadow-card',
        'disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:shadow-none',
        variants[variant], sizes[size], full && 'w-full', className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </m.button>
  );
}
