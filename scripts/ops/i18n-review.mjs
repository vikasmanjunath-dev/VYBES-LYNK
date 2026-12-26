// Builds the sheet a Hindi / Kannada reviewer fills in (task T-114). Safety and privacy text comes first. Run: npm run i18n:review
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** 1 = safety, privacy, location, reporting, account deletion; 2 = errors and sign-in; 3 = everything else. */
export function priority(key) {
  if (/^(mod\.|sf\.|safe\.|dm\.report|vf\.|mp\.|pr\.(never|share|who|ghost|loc|delete|noMuted|noBlocked)|fd\.(rep|check)|bd\.rep|ep\.(repH|seeS)|cp\.repH|gc\.repH|jn\.s3|tt\.(intro|let|noConn|onlyFree))/.test(key)) return 1;
  if (/^(err\.|au\.|su\.|v\.)/.test(key)) return 2;
  return 3;
}

/** One CSV cell; a leading = + - @ is quoted with ' so a spreadsheet never runs it as a formula. */
export const cell = (v) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`;

export function sheet(en, hi, kn) {
  const rows = Object.keys(en).sort((a, b) => priority(a) - priority(b) || a.localeCompare(b))
    .map((k) => [String(priority(k)), k, en[k], hi[k] ?? '', kn[k] ?? '', '', ''].map(cell).join(','));
  return `﻿${['Priority', 'Key', 'English', 'Hindi', 'Kannada', 'Hindi correction', 'Kannada correction'].map(cell).join(',')}\n${rows.join('\n')}\n`;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [{ DICT }, { default: hi }, { default: kn }] = await Promise.all(['i18n.ts', 'i18n.hi.ts', 'i18n.kn.ts'].map((f) => import(/* @vite-ignore */ `../../src/lib/${f}`)));
  const { MOD } = await import(/* @vite-ignore */ '../../src/lib/i18nMod.ts');
  const all = [DICT.en, hi, kn].map((d, i) => ({ ...d, ...Object.fromEntries(Object.entries(MOD).map(([k, v]) => [`mod.${k}`, v[i]])) }));
  mkdirSync('docs/testing', { recursive: true });
  writeFileSync('docs/testing/I18N_REVIEW.csv', sheet(...all));
  const keys = Object.keys(all[0]);
  console.log(`docs/testing/I18N_REVIEW.csv: ${keys.length} strings, ${keys.filter((k) => priority(k) === 1).length} safety/privacy first`);
}
