import type { ReactNode } from 'react';
import { CAMPUS } from '../config/campus';
import { Logo } from '../components/layout/Logo';
import { useT } from '../hooks/useT';

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  const { t } = useT();
  return (
    <div className="relative min-h-dvh">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
        <div className="mb-7 flex flex-col items-center gap-3 text-center">
          <Logo size={64} withText={false} />
          <h2 className="text-[1.75rem] font-bold tracking-[-0.02em]">VYBES <span className="text-accent">LYNK</span></h2>
          <p className="max-w-xs text-[0.9375rem] text-muted">Find your people. Discover your vibe. Build your circle.</p>
        </div>
        <div className="card p-6">
          <h1 className="text-[1.75rem] font-bold tracking-[-0.02em]">{title}</h1>
          {subtitle && <p className="mt-1 text-[0.9375rem] text-muted">{subtitle}</p>}
          <div className="mt-5">{children}</div>
        </div>
        {footer && <div className="mt-5 text-center text-[0.9375rem] text-muted">{footer}</div>}
        <p className="mt-6 text-center text-[0.8125rem] text-muted">{t('au.only').replace('{name}', CAMPUS.name)}</p>
      </div>
    </div>
  );
}
