export interface Mine { cgpa: string; tenth: string; twelfth: string; backlogs: string; history: boolean }
export interface Rule { minCgpa: string; minTenth: string; minTwelfth: string; maxBacklogs: string; allowHistory: boolean }
export type Fail = 'cgpa' | 'tenth' | 'twelfth' | 'backlogs' | 'history';
/** A blank rule is not checked; a blank own value fails a set rule. */
export function check(me: Mine, rule: Rule): Fail[] {
  const out: Fail[] = [];
  const set = (s: string) => s.trim() !== '';
  for (const [f, min] of [['cgpa', rule.minCgpa], ['tenth', rule.minTenth], ['twelfth', rule.minTwelfth]] as const)
    if (set(min) && !(set(me[f]) && Number(me[f]) >= Number(min))) out.push(f);
  if (set(rule.maxBacklogs) && !(set(me.backlogs) && Number(me.backlogs) <= Number(rule.maxBacklogs))) out.push('backlogs');
  if (!rule.allowHistory && me.history) out.push('history');
  return out;
}
