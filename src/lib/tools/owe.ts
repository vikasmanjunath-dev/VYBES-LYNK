export interface Debt { id: string; who: string; amount: number; dir: 'lent' | 'borrowed'; note: string; settled: boolean }
/** Positive: they owe you. Names match ignoring case and surrounding spaces. */
export function net(items: Debt[]): [string, number][] {
  const by = new Map<string, [string, number]>();
  for (const x of items.filter((i) => !i.settled)) {
    const key = x.who.trim().toLowerCase();
    const [name, sum] = by.get(key) ?? [x.who.trim(), 0];
    by.set(key, [name, sum + (x.dir === 'lent' ? x.amount : -x.amount)]);
  }
  return [...by.values()].filter(([, n]) => n !== 0);
}
