/**
 * Text hygiene, the client twin of private.clean_text() in the database (the server is the authority; this gives instant, identical feedback
 * and keeps the demo backend honest). Strips control characters, bidi overrides / isolates and zero-width characters, so a name or a message
 * cannot be made to read differently from how it was typed (reordering, invisible padding, impersonation).
 * Ordinary text, emoji and Indic scripts pass through untouched. Zero-width joiners (U+200D) ARE removed: they are also used to hide text,
 * and the cost is that a few ZWJ emoji sequences render as separate emoji. Documented in DECISIONS.md.
 */
const BS = String.fromCharCode(92);
const hex = (cp: number) => BS + 'u' + cp.toString(16).toUpperCase().padStart(4, '0');
const RANGES: [number, number][] = [
  [0x0001, 0x0008], [0x000b, 0x000d], [0x000e, 0x001f], [0x007f, 0x009f], [0x00ad, 0x00ad], [0x061c, 0x061c],
  [0x200b, 0x200f], [0x202a, 0x202e], [0x2060, 0x206f], [0xfeff, 0xfeff], [0xfff9, 0xfffb],
];
const STRIP = new RegExp('[' + RANGES.map(([a, b]) => (a === b ? hex(a) : hex(a) + '-' + hex(b))).join('') + ']', 'g');
const LINE_SEP = new RegExp('[' + hex(0x2028) + hex(0x2029) + ']', 'g');

/** keepNewlines = false for names / tags (one line), true for bios and chat. */
export function cleanText(t: string, keepNewlines = false): string {
  const s = t.replace(LINE_SEP, keepNewlines ? '\n' : ' ').replace(STRIP, '');
  return keepNewlines ? s : s.replace(/[\t\n]/g, ' ');
}

/** What the server will store for a display name. */
export function cleanName(t: string): string {
  return cleanText(t, false).trim().replace(/\s+/g, ' ');
}

/** Multi-line text as the server stores it: control characters removed, runs of spaces/tabs collapsed, ends trimmed (newlines kept). */
export function tidyMultiline(t: string): string {
  return cleanText(t, true).replace(/[ \t]+/g, ' ').trim();
}

/** No links, @handles, e-mail or phone numbers (same pattern as private.feed_unsafe). */
export const feedUnsafe = (t: string): boolean => /(https?:|www\.|[a-z0-9-]+\.(com|in|org|net|me|io|co|app|ly|gg)\b|@[a-z0-9_.]{2,}|(\d[\s.-]?){10,})/i.test(t);
