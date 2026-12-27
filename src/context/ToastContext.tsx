import clsx from 'clsx';
import { Bell, CheckCircle2, Info, XCircle } from 'lucide-react';
import { toastMs } from '../lib/toastTime';
import { AnimatePresence, m, SPRING_SHEET } from '../lib/motion';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

type Tone = 'info' | 'success' | 'error' | 'request';
interface ToastItem { id: number; title: string; body?: string; tone: Tone }
interface ToastApi { toast: (t: { title: string; body?: string; tone?: Tone }) => void }

const Ctx = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  // one timer per toast, so a finger or pointer resting on one can hold it (WCAG 2.2.1)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const release = useCallback((id: number, ms: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.set(id, setTimeout(() => { timers.current.delete(id); setItems((cur) => cur.filter((x) => x.id !== id)); }, ms));
  }, []);
  const hold = useCallback((id: number) => clearTimeout(timers.current.get(id)), []);

  const toast = useCallback((t: { title: string; body?: string; tone?: Tone }) => {
    const id = nextId.current++;
    setItems((cur) => [...cur.slice(-3), { id, title: t.title, body: t.body, tone: t.tone ?? 'info' }]);
    release(id, toastMs(t.title, t.body, t.tone));
  }, [release]);
  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 top-0 z-[3000] flex flex-col items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),12px)]"
      >
        <AnimatePresence initial={false}>
        {items.map((t) => (
          <m.div
            key={t.id}
            layout
            role={t.tone === 'error' ? 'alert' : 'status'}
            data-testid="toast"
            onPointerEnter={() => hold(t.id)}
            onPointerLeave={() => release(t.id, toastMs(t.title, t.body, t.tone))}
            onPointerCancel={() => release(t.id, toastMs(t.title, t.body, t.tone))}
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ opacity: 0, y: -16, transition: { duration: 0.2 } }}
            transition={SPRING_SHEET}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.6, bottom: 0.05 }}
            onDragEnd={(_, info) => { if (info.offset.y < -24 || info.velocity.y < -300) setItems((cur) => cur.filter((x) => x.id !== t.id)); }}
            className={clsx(
              'glass pointer-events-auto flex w-full max-w-sm touch-none items-start gap-3 rounded-full px-4 py-3 shadow-floating',
              (t.body ?? '') && 'rounded-[26px]',
            )}
          >
            <span className={clsx('mt-0.5', t.tone === 'error' ? 'text-danger' : t.tone === 'success' ? 'text-ok' : t.tone === 'request' ? 'text-accent' : 'text-accent')}>
              {t.tone === 'error' ? <XCircle className="h-5 w-5" aria-hidden /> : t.tone === 'success' ? <CheckCircle2 className="h-5 w-5" aria-hidden /> : t.tone === 'request' ? <Bell className="h-5 w-5" aria-hidden /> : <Info className="h-5 w-5" aria-hidden />}
            </span>
            <div className="min-w-0">
              <p className="text-subhead font-semibold">{t.title}</p>
              {t.body && <p className="text-[0.8125rem] text-ink">{t.body}</p>}
            </div>
          </m.div>
        ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): ToastApi {
  const c = useContext(Ctx);
  if (!c) throw new Error('useToast must be used inside <ToastProvider>');
  return c;
}
