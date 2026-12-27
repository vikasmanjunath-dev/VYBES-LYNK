import { TOOLS, type ToolKey } from '../lib/i18nTools';
import { useT } from './useT';

/** `tt('key', { n: 3 })`: the student tools' own words, loaded only with them. */
export function useToolT() {
  const { lang } = useT();
  const at = lang === 'hi' ? 1 : lang === 'kn' ? 2 : 0;
  return (k: ToolKey, vars?: Record<string, string | number>): string =>
    TOOLS[k][at].replace(/\{(\w+)\}/g, (m, n: string) => String(vars?.[n] ?? m));
}
