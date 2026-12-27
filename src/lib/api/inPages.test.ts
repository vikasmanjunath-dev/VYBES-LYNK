import { describe, expect, it, vi } from 'vitest';
import { inPages } from './inPages';

const all = Array.from({ length: 130 }, (_, i) => ({ id: String(i) }));
const db = (rows = all) => vi.fn(async (limit: number, offset: number) => rows.slice(offset, offset + Math.min(limit, 50)));

describe('reading past the database row cap', () => {
  it('asks in chunks until the limit is filled', async () => {
    const get = db();
    expect(await inPages({ limit: 120, offset: 0 }, 50, get)).toHaveLength(120);
    expect(get.mock.calls).toEqual([[50, 0], [50, 50], [20, 100]]);
  });
  it('stops when there is nothing more, with one call for a short list', async () => {
    expect(await inPages({ limit: 200, offset: 0 }, 50, db())).toHaveLength(130);
    const get = db(all.slice(0, 3));
    expect(await inPages({ limit: 20, offset: 0 }, 50, get)).toHaveLength(3);
    expect(get).toHaveBeenCalledTimes(1);
  });
  it('drops a row that moved into the next chunk', async () => {
    const get = vi.fn(async (_l: number, offset: number) => (offset === 0 ? [{ id: 'a' }, { id: 'b' }] : [{ id: 'b' }]));
    expect(await inPages({ limit: 4, offset: 0 }, 2, get)).toEqual([{ id: 'a' }, { id: 'b' }]);
  });
});
