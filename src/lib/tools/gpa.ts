const r2 = (n: number) => Math.round(n * 100) / 100;
function weighted(xs: { w: number; v: number }[]): number | null {
  const total = xs.reduce((s, x) => s + x.w, 0);
  return total > 0 ? r2(xs.reduce((s, x) => s + x.w * x.v, 0) / total) : null;
}
export const sgpa = (courses: { credits: number; points: number }[]) => weighted(courses.map((c) => ({ w: c.credits, v: c.points })));
export const cgpa = (sems: { sgpa: number; credits: number }[]) => weighted(sems.map((s) => ({ w: s.credits, v: s.sgpa })));
/** Average SGPA needed over the remaining credits; null when above 10, 0 when already met. */
export function neededSgpa(sems: { sgpa: number; credits: number }[], target: number, remaining: number): number | null {
  if (!(remaining > 0) || !(target > 0)) return null;
  const done = sems.reduce((s, x) => s + x.credits, 0), got = sems.reduce((s, x) => s + x.credits * x.sgpa, 0);
  const need = r2(Math.max(0, (target * (done + remaining) - got) / remaining));
  return need > 10 ? null : need;
}
/** (CGPA - offset) x 10. The offset is a scheme rule the student can change. */
export const vtuPercent = (c: number, offset = 0.75): number => Math.max(0, r2((c - offset) * 10));
