/** Money is kept as whole paise so sums are exact. */
export function toPaise(v: string): number | null {
  const n = Number(v);
  return v.trim() && Number.isFinite(n) && n > 0 && n <= 10_000_000 ? Math.round(n * 100) : null;
}
export const inr = (paise: number): string => (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
