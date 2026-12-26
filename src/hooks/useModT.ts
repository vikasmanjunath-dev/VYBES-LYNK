import { modText, modValue } from '../lib/i18nMod';
import { useT } from './useT';

/** `const { m, v } = useModT()`: moderator words and server values in the chosen language. */
export function useModT() {
  const { lang } = useT();
  return { m: modText(lang), v: (value: string) => modValue(lang, value) };
}
