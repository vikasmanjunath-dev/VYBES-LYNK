export interface Shift { id: string; who: string; start: string; end: string }
/** Same person in two shifts that overlap; back-to-back is allowed. Times are `datetime-local` strings. */
export const overlaps = (shifts: Shift[], s: Omit<Shift, 'id'>): boolean =>
  shifts.some((x) => x.who.trim().toLowerCase() === s.who.trim().toLowerCase() && x.start < s.end && x.end > s.start);
