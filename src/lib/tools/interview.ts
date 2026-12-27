/** A random index other than the current one. */
export function pickNext(total: number, current: number, rand: () => number = Math.random): number {
  if (total < 2) return 0;
  const i = Math.floor(rand() * (total - 1));
  return i >= current ? i + 1 : i;
}
