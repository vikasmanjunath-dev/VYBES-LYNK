import { expect, it } from 'vitest';
import { translate, type Key } from './i18n';
import { KIND_TEXT, NOTIFY_KINDS, OUTCOME_TEXT } from './trust';

const en = (k: string) => translate('en', k as Key);

it('on-screen English matches the report and pop-up rules it stands for', () => {
  for (const [k, v] of Object.entries(KIND_TEXT)) expect(en(`rk.${k}`)).toBe(v);
  for (const [k, v] of Object.entries(OUTCOME_TEXT)) expect(en(`ro.${k}`)).toBe(v);
  for (const k of NOTIFY_KINDS) expect([en(`nt.${k.kind}`), en(`nt.${k.kind}H`)]).toEqual([k.label, k.hint]);
});
