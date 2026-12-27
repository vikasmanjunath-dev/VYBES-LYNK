export function splitWeighted(paise: number, weights: number[]): number[] {
  const total = weights.reduce((a, b) => a + b, 0);
  if (weights.length < 2 || weights.length > 30 || !(total > 0) || weights.some((w) => !(w >= 0))) return [];
  const exact = weights.map((w) => (paise * w) / total), out = exact.map(Math.floor);
  const order = exact.map((x, i) => [x - out[i]!, i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0, left = paise - out.reduce((a, b) => a + b, 0); k < left; k++) out[order[k]![1]]!++;
  return out;
}
export const splitEqual = (paise: number, n: number): number[] => (Number.isInteger(n) && n >= 2 && n <= 30 ? splitWeighted(paise, Array<number>(n).fill(1)) : []);
