import { describe, expect, it } from 'vitest';
import { cleanName, cleanText } from './text';

const ch = (...cps: number[]) => String.fromCharCode(...cps);
const RLO = ch(0x202e), LRI = ch(0x2066), PDI = ch(0x2069), ZWSP = ch(0x200b), ZWJ = ch(0x200d), BOM = ch(0xfeff), BEL = ch(7), NEL = ch(0x85), SHY = ch(0xad), LS = ch(0x2028);

describe('cleanText', () => {
  it('strips bidi overrides / isolates, zero-width, BOM, soft hyphen and C0 / C1 controls', () => {
    expect(cleanText(`a${RLO}b${ZWSP}c${BEL}d${NEL}e${LRI}f${PDI}g${BOM}h${SHY}i${ZWJ}j`)).toBe('abcdefghij');
  });
  it('names: tabs, newlines and line separators become a space', () => {
    expect(cleanText(`a\nb\tc${LS}d`)).toBe('a b c d');
  });
  it('free text keeps newline and tab, drops carriage returns', () => {
    expect(cleanText('a\r\nb\tc', true)).toBe('a\nb\tc');
    expect(cleanText(`a${LS}b`, true)).toBe('a\nb');
  });
  it('leaves ordinary text, emoji and Indic scripts alone', () => {
    const s = 'Ananya 🎉 ಕನ್ನಡ हिन्दी தமிழ் 👍🏽';
    expect(cleanText(s)).toBe(s);
  });
  it('an invisible-only message becomes empty (the server then refuses it)', () => {
    expect(cleanText(`${ZWSP}${RLO}  ${BOM}`, true).trim()).toBe('');
  });
});

describe('cleanName', () => {
  it('matches what the database stores', () => {
    expect(cleanName(`Ana${RLO}ya${ZWSP}  Kul${BEL}karni `)).toBe('Anaya Kulkarni');
  });
  it('collapses inner whitespace', () => { expect(cleanName('  Ravi    Kumar ')).toBe('Ravi Kumar'); });
});

import { tidyMultiline } from './text';
describe('tidyMultiline', () => {
  it('collapses spaces and tabs, keeps newlines, strips control chars, trims', () => {
    expect(tidyMultiline('  a \t b\u0007\n\n c  ')).toBe('a b\n\n c');
  });
});
