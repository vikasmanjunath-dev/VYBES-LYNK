import clsx from 'clsx';
import { useT } from '../../hooks/useT';
import { validationText } from '../../lib/validationText';
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

interface Wrap { label: string; error?: string | null; hint?: ReactNode; className?: string }

function Shell({ id, label, error, hint, className, children }: Wrap & { id: string; children: ReactNode }) {
  const { lang } = useT();
  return (
    <div className={clsx('space-y-1.5', className)}>
      <label htmlFor={id} className="block px-1 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{label}</label>
      {children}
      {error ? (
        <p key={error} id={`${id}-err`} role="alert" className="shake px-1 text-footnote font-medium text-danger">{validationText(error, lang)}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="px-1 text-[0.8125rem] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
const describedBy = (id: string, error?: string | null, hint?: ReactNode) => (error ? `${id}-err` : hint ? `${id}-hint` : undefined);

export function TextField({ label, error, hint, className, ...rest }: Wrap & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <input id={id} className="input" aria-invalid={!!error} aria-describedby={describedBy(id, error, hint)} {...rest} />
    </Shell>
  );
}

export function SelectField({ label, error, hint, className, children, ...rest }: Wrap & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <select id={id} className="input appearance-none bg-no-repeat pr-9" aria-invalid={!!error} aria-describedby={describedBy(id, error, hint)} {...rest}>
        {children}
      </select>
    </Shell>
  );
}

export function TextAreaField({ label, error, hint, className, ...rest }: Wrap & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <textarea id={id} className="input min-h-24 resize-y" aria-invalid={!!error} aria-describedby={describedBy(id, error, hint)} {...rest} />
    </Shell>
  );
}
