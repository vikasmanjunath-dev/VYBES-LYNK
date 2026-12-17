import clsx from 'clsx';
import { AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useT } from '../../hooks/useT';
import { Button } from './Button';

export function Spinner({ label }: { label?: string }) {
  const { t } = useT();
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-10 text-muted">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      <span className="text-sm font-medium">{label ?? t('as.loading')}…</span>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={clsx('shimmer rounded-xl bg-[rgb(var(--fill)/var(--fill-a))]', className)} />;
}

export function CardSkeletons({ count = 3 }: { count?: number }) {
  const { t } = useT();
  return (
    <div role="status" aria-label={t('as.loading')} className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card flex items-center gap-3 p-4">
          <Skeleton className="h-12 w-12 rounded-full" />
          <div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-3/4" /></div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[20px] bg-surface px-6 py-10 text-center shadow-card">
      <div aria-hidden className="grid h-16 w-16 place-items-center text-[rgb(var(--fill)/0.6)] [&>svg]:h-16 [&>svg]:w-16 [&>svg]:stroke-[1.25]">{icon ?? <Inbox />}</div>
      <h3 className="text-title3">{title}</h3>
      {children && <p className="max-w-xs text-subhead text-muted">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useT();
  return (
    <div role="alert" className="flex flex-col items-center gap-2 rounded-[20px] bg-surface px-6 py-8 text-center shadow-card">
      <AlertTriangle className="h-6 w-6 text-danger" aria-hidden />
      <p className="text-sm font-semibold text-ink">{message}</p>
      {onRetry && <Button size="sm" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={onRetry}>{t('ui.tryAgain')}</Button>}
    </div>
  );
}
