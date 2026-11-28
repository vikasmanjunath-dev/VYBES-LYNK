import { useSyncExternalStore } from 'react';
import { getLang, langSnapshot, setLang, subscribeLang, translate, type Key, type Lang } from '../lib/i18n';

/** `const { t, lang, setLang } = useT()`; re-renders when the language changes or its words arrive. */
export function useT(): { t: (k: Key) => string; lang: Lang; setLang: (l: Lang) => void } {
  useSyncExternalStore(subscribeLang, langSnapshot, () => 'en:1');
  const lang = getLang();
  return { t: (k) => translate(lang, k), lang, setLang };
}
