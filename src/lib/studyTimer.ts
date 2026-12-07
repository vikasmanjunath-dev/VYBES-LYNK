/** Shared study timer. Nothing is stored per tick: every phone works the phase out from the room's start time, so everyone sees the same thing. */
export interface TimerState { phase: 'focus' | 'break'; remainingMs: number; cycle: number; phaseMs: number }
export function timerAt(startedAt: string | number, focusMin: number, breakMin: number, now: number = Date.now()): TimerState {
  const start = typeof startedAt === 'number' ? startedAt : Date.parse(startedAt);
  const focus = focusMin * 60_000, brk = breakMin * 60_000, cycleMs = focus + brk;
  const t = Math.max(0, now - (Number.isFinite(start) ? start : now));
  const cycle = Math.floor(t / cycleMs), into = t % cycleMs;
  return into < focus ? { phase: 'focus', remainingMs: focus - into, cycle: cycle + 1, phaseMs: focus } : { phase: 'break', remainingMs: cycleMs - into, cycle: cycle + 1, phaseMs: brk };
}
/** The message for a phase change, or null on first sight and while nothing changed. */
export function phaseAlert(previous: TimerState['phase'] | null, next: TimerState['phase']): string | null {
  if (previous === null || previous === next) return null;
  return next === 'break' ? 'Break time. Stretch and drink water.' : 'Back to focus.';
}
/** 24:05 style. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
