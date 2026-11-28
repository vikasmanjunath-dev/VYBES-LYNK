import clsx from 'clsx';
import { AnimatePresence, LazyMotion, MotionConfig, m, useReducedMotion, type Transition } from 'framer-motion';
import type { ReactNode } from 'react';
import { useReduceMotionPref } from './motionPref';

/** Motion tokens (spec). Only transform + opacity are animated. */
export const EASE_STANDARD = [0.25, 0.1, 0.25, 1] as const;
export const EASE_OUT_EXPO = [0.32, 0.72, 0, 1] as const;
export const SPRING_SHEET: Transition = { type: 'spring', stiffness: 300, damping: 30, mass: 1 };
export const SPRING_SNAPPY: Transition = { type: 'spring', stiffness: 500, damping: 35 };

/** Framer Motion's features load lazily so they stay out of the critical bundle. */
const features = () => import('./motionFeatures').then((r) => r.default);

/** reducedMotion="user": with prefers-reduced-motion, movement/scale animations are dropped and only opacity animates. */
export function MotionProvider({ children }: { children: ReactNode }) {
  const forced = useReduceMotionPref();
  return (
    <MotionConfig reducedMotion={forced ? 'always' : 'user'}>
      <LazyMotion features={features} strict>{children}</LazyMotion>
    </MotionConfig>
  );
}
export { AnimatePresence, m, useReducedMotion };

/** List entrance: fade + 8px rise, 300 ms, 40 ms stagger, capped at 8 items. */
export const enter = (i: number) => ({
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.3, delay: Math.min(i, 7) * 0.04, ease: EASE_OUT_EXPO },
});

/** Small haptic tick where supported. */
export function haptic(ms = 10) {
  try { navigator.vibrate?.(ms); } catch { /* unsupported */ }
}

/** A number that rolls vertically (250 ms) when its value changes. */
export function Roll({ value, className }: { value: ReactNode; className?: string }) {
  return (
    <span className={clsx('inline-block overflow-hidden tabular-nums', className)}>
      <m.span key={String(value)} className="inline-block" initial={{ y: '55%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}>
        {value}
      </m.span>
    </span>
  );
}

/** Check mark that draws itself in over 300 ms. */
export function DrawCheck({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <m.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, ease: EASE_OUT_EXPO }} />
    </svg>
  );
}
