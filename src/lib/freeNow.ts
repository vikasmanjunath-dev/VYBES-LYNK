import { WIN_END, WIN_START } from './timetable';
import type { FreeWindow } from './types';

export const MAX_ASKED = 12;
/** Less than this left is not enough to meet. */
export const MIN_LEFT = 20;

/** Timetable day (0 = Monday) and minutes since midnight, in the device's time. */
export const clockOf = (d: Date) => ({ day: (d.getDay() + 6) % 7, min: d.getHours() * 60 + d.getMinutes() });

/** Monday to Saturday inside the hours the overlap looks at; outside it there is nothing to ask. */
export function campusHours(d: Date): boolean {
  const { day, min } = clockOf(d);
  return day <= 5 && min >= WIN_START && min <= WIN_END - MIN_LEFT;
}

/** Minute the current shared free window ends, or null when not free right now. */
export function freeUntil(windows: FreeWindow[], d: Date): number | null {
  const { day, min } = clockOf(d);
  const w = windows.find((x) => x.day === day && x.start <= min && x.end - min >= MIN_LEFT);
  return w ? w.end : null;
}
