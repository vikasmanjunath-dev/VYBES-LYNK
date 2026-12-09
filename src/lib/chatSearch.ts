/** Messages whose text contains every word typed, ignoring case and accents. Only what is already loaded is searched. */
const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function searchMessages<T extends { body: string }>(list: T[], query: string): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return list;
  return list.filter((m) => { const body = fold(m.body); return words.every((w) => body.includes(w)); });
}
