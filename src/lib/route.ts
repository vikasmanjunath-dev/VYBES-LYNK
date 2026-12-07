/** The last screen the person was on before the current one (tab switches included), so "Send feedback" can say where it happened. */
const trail: string[] = [];
export function rememberPath(p: string): void { if (trail[trail.length - 1] !== p) { trail.push(p); if (trail.length > 8) trail.shift(); } }
/** Most recent path that is not `exclude` (the page asking). Null when there is none. */
export function previousPath(exclude: string): string | null {
  for (let i = trail.length - 1; i >= 0; i--) if (trail[i] !== exclude) return trail[i]!;
  return null;
}
export const resetTrail = (): void => { trail.length = 0; };
