export const UNITS = {
  base: { '2': 2, '8': 8, '10': 10, '16': 16 },
  length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, in: 0.0254, ft: 0.3048, mi: 1609.344 },
  mass: { kg: 1, g: 0.001, mg: 0.000001, lb: 0.45359237, t: 1000 },
  temp: { C: 0, F: 0, K: 0 },
  data: { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, bit: 0.125 },
} as const;
export type Kind = keyof typeof UNITS;
const tidy = (n: number) => String(Number(n.toPrecision(10)));

export function convert(kind: Kind, value: string, from: string, to: string): string | null {
  const v = value.trim();
  const units = UNITS[kind] as Record<string, number>;
  if (!v || !(from in units) || !(to in units)) return null;
  if (kind === 'base') {
    const digits = '0123456789abcdef'.slice(0, units[from]);
    if (v.length > 64 || ![...v.toLowerCase()].every((c) => digits.includes(c))) return null;
    const n = [...v.toLowerCase()].reduce((a, c) => a * BigInt(units[from]!) + BigInt(digits.indexOf(c)), BigInt(0));
    return n.toString(units[to]).toUpperCase();
  }
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  if (kind === 'temp') {
    const c = from === 'F' ? ((n - 32) * 5) / 9 : from === 'K' ? n - 273.15 : n;
    return tidy(to === 'F' ? (c * 9) / 5 + 32 : to === 'K' ? c + 273.15 : c);
  }
  return tidy((n * units[from]!) / units[to]!);
}
