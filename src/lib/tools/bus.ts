/** Times are minutes after midnight, typed by the student. */
export function nextBus(times: number[], now: number): { time: number; tomorrow: boolean } | null {
  const xs = [...times].sort((a, b) => a - b);
  const later = xs.find((t) => t >= now);
  if (later !== undefined) return { time: later, tomorrow: false };
  return xs.length ? { time: xs[0]!, tomorrow: true } : null;
}
export const leaveBy = (start: number, travel: number): number => Math.max(0, start - travel);
