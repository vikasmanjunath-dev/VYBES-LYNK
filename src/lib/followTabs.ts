/** A setting changed in another tab or window of the app applies here too, without a reload. */
import { loadLang, setLang } from './i18n';
import { applyReduceMotion, loadReduceMotion } from './motionPref';
import { applyTextSize, loadTextSize } from './textSize';
import { applyTheme, loadTheme } from './theme';

export function followOtherTabs(): () => void {
  const on = (e: StorageEvent) => {
    if (e.key === 'vl-lang') setLang(loadLang());
    else if (e.key === 'vl-theme') applyTheme(loadTheme());
    else if (e.key === 'vl-textsize') applyTextSize(loadTextSize());
    else if (e.key === 'vl-reduce-motion') applyReduceMotion(loadReduceMotion());
  };
  window.addEventListener('storage', on);
  return () => window.removeEventListener('storage', on);
}
