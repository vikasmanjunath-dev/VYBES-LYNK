/** Unverified scheme rules: the screen tells the student to check their own, and the CIE/SEE limits can be changed there. */
export const GRADES: [number, string, number][] = [[90, 'O', 10], [80, 'A+', 9], [70, 'A', 8], [60, 'B+', 7], [55, 'B', 6], [50, 'C', 5], [40, 'P', 4], [0, 'F', 0]];
export interface Scheme { cieMax: number; ciePass: number; seePass: number; totalPass: number }
export const SCHEME: Scheme = { cieMax: 50, ciePass: 20, seePass: 35, totalPass: 40 };
export const gradeFor = (total: number): [string, number] => { const g = GRADES.find(([min]) => total >= min) ?? GRADES[GRADES.length - 1]!; return [g[1], g[2]]; };
/** SEE marks out of 100 (scaled to the part CIE does not cover) needed for `target` total; null when it cannot be reached. */
export function seeNeeded(cie: number, target: number, s: Scheme = SCHEME): number | null {
  if (cie < s.ciePass || cie > s.cieMax || s.cieMax >= 100) return null;
  const need = Math.max(s.seePass, Math.ceil(((target - cie) * 100) / (100 - s.cieMax)));
  return need > 100 ? null : need;
}
