export interface Focus { startedAt: number | null; len: 25 | 50; log: Record<string, number> }
/** Worked out from the start time, so leaving the app or reloading changes nothing. */
export const minutesDone = (f: Focus, now: number): number => (f.startedAt === null ? 0 : Math.min(f.len, Math.max(0, Math.floor((now - f.startedAt) / 60_000))));
export const stop = (f: Focus, now: number, day: string): Focus => ({ ...f, startedAt: null, log: { ...f.log, [day]: (f.log[day] ?? 0) + minutesDone(f, now) } });
