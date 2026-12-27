export function shuffle<T>(xs: T[], rand: () => number = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}
export function teams(names: string[], k: number, rand: () => number = Math.random): string[][] {
  const n = Math.max(1, Math.min(Math.floor(k) || 1, names.length || 1));
  const out = Array.from({ length: n }, () => [] as string[]);
  shuffle(names, rand).forEach((x, i) => out[i % n]!.push(x));
  return out;
}
