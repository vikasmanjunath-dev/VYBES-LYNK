/** The body of a photo sent without a caption. It is never shown, so it is never searched. */
export const PHOTO_PLACEHOLDER = '📷 Photo';

/** Ignores case and Latin accents. Vowel signs in Indian scripts are separate letters and are kept. */
const foldChar = (c: string) => c.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** The folded text, plus where each folded unit came from in the original. */
function foldWithMap(text: string) {
  let out = '';
  const from: number[] = []; const to: number[] = [];
  let at = 0;
  for (const c of text) {
    const f = foldChar(c);
    for (let i = 0; i < f.length; i++) { from.push(at); to.push(at + c.length); }
    if (!f && to.length) to[to.length - 1] = at + c.length;   // a separate accent belongs to the letter before it
    out += f;
    at += c.length;
  }
  return { out, from, to };
}

const wordsOf = (query: string) => foldWithMap(query).out.split(/\s+/).filter(Boolean);

/** Messages whose text contains every word typed. Only what is already loaded is searched. */
export function searchMessages<T extends { body: string; image_path?: string | null }>(list: T[], query: string): T[] {
  const words = wordsOf(query);
  if (words.length === 0) return list;
  return list.filter((m) => { if (m.image_path && m.body === PHOTO_PLACEHOLDER) return false; const body = foldWithMap(m.body).out; return words.every((w) => body.includes(w)); });
}

/** [start, end) ranges of the original text to mark, in order and not overlapping. */
export function matchRanges(text: string, query: string): [number, number][] {
  const { out, from, to } = foldWithMap(text);
  const found: [number, number][] = [];
  for (const w of wordsOf(query)) {
    for (let i = out.indexOf(w); i !== -1; i = out.indexOf(w, i + w.length)) {
      let start = from[i]!; let end = to[i + w.length - 1]!;
      while (start > 0 && /\p{M}/u.test(text[start]!)) start -= 1;
      while (end < text.length && /\p{M}/u.test(text[end]!)) end += 1;   // never cut a letter from its vowel sign
      found.push([start, end]);
    }
  }
  found.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [s, e] of found) {
    const last = merged[merged.length - 1];
    if (last && s <= last[1]) last[1] = Math.max(last[1], e); else merged.push([s, e]);
  }
  return merged;
}
