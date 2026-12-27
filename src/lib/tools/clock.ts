/** Seconds since a start timestamp, never counted from ticks. */
export const elapsed = (from: number | null, now: number): number => (from === null ? 0 : Math.max(0, Math.floor((now - from) / 1000)));
export const cue = (sec: number, len: number): 'wrap' | 'up' | null => (len <= 0 ? null : sec >= len ? 'up' : sec >= len * 0.75 ? 'wrap' : null);
export const mmss = (sec: number): string => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
