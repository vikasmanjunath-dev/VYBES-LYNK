export type Level = 1 | 2 | 3;
export function question(rand: () => number, level: Level): { text: string; answer: number } {
  const max = [20, 100, 500][level - 1]!;
  const int = (n: number) => 1 + Math.floor(rand() * n);
  const kind = Math.floor(rand() * 5);
  if (kind === 0) { const a = int(max), b = int(max); return { text: `${a} + ${b}`, answer: a + b }; }
  if (kind === 1) { const b = int(max), a = b + int(max); return { text: `${a} - ${b}`, answer: a - b }; }
  if (kind === 2) { const a = int(level * 12), b = int(12); return { text: `${a} x ${b}`, answer: a * b }; }
  if (kind === 3) { const b = 1 + int(11), q = int(level * 12); return { text: `${b * q} ÷ ${b}`, answer: q }; }
  const p = 5 * int(19), n = 20 * int(level * 10);
  return { text: `${p} % of ${n}`, answer: (p * n) / 100 };
}
