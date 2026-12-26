import { usePageTitle } from '../../lib/docTitle';
import clsx from 'clsx';
import { useT } from '../../hooks/useT';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * iOS large-title page. The big title scrolls away and a translucent compact bar with the
 * small title fades in (like UINavigationBar with large titles).
 */
export function Page({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  const { t } = useT();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [compact, setCompact] = useState(false);
  usePageTitle(title);
  useEffect(() => {
    const el = titleRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setCompact(!!e && !e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [title]);
  return (
    <div className="mx-auto w-full max-w-3xl">
      <div aria-hidden={compact ? undefined : true} className={clsx('glass sticky top-0 z-30 -mb-11 flex h-11 items-center justify-center border-b-[0.5px] border-line px-4 pt-[env(safe-area-inset-top)] transition-opacity duration-200', compact ? 'opacity-100' : 'pointer-events-none opacity-0')}>
        {compact ? (
          <button type="button" title={t('page.top')} className="h-11 w-full truncate text-headline"
            onClick={() => { document.getElementById('main')?.scrollTo?.({ top: 0 }); titleRef.current?.scrollIntoView?.({ block: 'nearest' }); }}>{title}<span className="sr-only">. {t('page.top')}</span></button>
        ) : <span className="truncate text-headline">{title}</span>}
      </div>
      <div className="px-4 min-[428px]:px-5 pb-6 pt-[max(env(safe-area-inset-top),16px)] md:px-8 md:pt-10">
        <header className="mb-5 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 ref={titleRef} className="text-largetitle">{title}</h1>
            {subtitle && <p className="mt-1 text-body text-muted">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
        {children}
      </div>
    </div>
  );
}

export function Section({ title, count, children, id }: { title: string; count?: number; children: ReactNode; id?: string }) {
  return (
    <section aria-labelledby={id} className="mt-6">
      <h2 id={id} className="mb-2.5 flex items-center gap-2 px-1 text-title2">
        {title}
        {count !== undefined && <span className="rounded-full bg-[rgb(var(--fill)/0.16)] px-2 py-0.5 text-[0.8125rem] font-semibold text-muted">{count}</span>}
      </h2>
      {children}
    </section>
  );
}
