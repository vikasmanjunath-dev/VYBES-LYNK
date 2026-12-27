export interface Card { front: string; back: string }
export interface Deck { name: string; cards: Card[] }
export const MAX_DECKS = 30, MAX_CARDS = 200;
/** A known card leaves the queue; a missed one comes back three places later. */
export function next<T>(queue: T[], knew: boolean): T[] {
  const [head, ...rest] = queue;
  if (head === undefined || knew) return rest;
  rest.splice(3, 0, head);
  return rest;
}
export const encodeDeck = (d: Deck): string => 'VLD1:' + JSON.stringify({ n: d.name, c: d.cards.map((c) => [c.front, c.back]) });
export function decodeDeck(text: string): Deck {
  const bad = () => new Error('bad_deck');
  const t = text.trim();
  if (!t.startsWith('VLD1:') || t.length > 250_000) throw bad();
  let v: unknown;
  try { v = JSON.parse(t.slice(5)); } catch { throw bad(); }
  const { n, c } = (v ?? {}) as { n?: unknown; c?: unknown };
  const str = (s: unknown): s is string => typeof s === 'string' && s.length <= 500;
  if (!str(n) || !n.trim() || !Array.isArray(c) || c.length > MAX_CARDS || !c.every((x) => Array.isArray(x) && x.length === 2 && x.every(str))) throw bad();
  return { name: n.slice(0, 60), cards: (c as [string, string][]).map(([front, back]) => ({ front, back })) };
}
