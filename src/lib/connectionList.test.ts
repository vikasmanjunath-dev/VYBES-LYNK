import { describe, expect, it } from 'vitest';
import { arrangeConnections } from './connectionList';

const names: Record<string, string> = { a: 'Diya Rao', b: 'Vihaan Menon', c: 'Ananya K' };
const run = (unread: Record<string, number>, q = '') => arrangeConnections(['a', 'b', 'c'], (x) => x, (id) => names[id]!, unread, q);

describe('arrangeConnections', () => {
  it('puts unread chats first and keeps the rest in order', () => expect(run({ c: 2 })).toEqual(['c', 'a', 'b']));
  it('filters by name', () => expect(run({}, ' men ')).toEqual(['b']));
});
