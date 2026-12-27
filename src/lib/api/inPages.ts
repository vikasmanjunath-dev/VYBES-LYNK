/** The database returns at most `cap` rows per call; a longer list ("Show more") is read in several calls.
 *  A row added between two calls shifts the rest down, so repeats are dropped. */
export async function inPages<T extends { id: string }>(page: { limit: number; offset: number }, cap: number, get: (limit: number, offset: number) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [], seen = new Set<string>();
  for (let read = 0; read < page.limit;) {
    const want = Math.min(cap, page.limit - read);
    const rows = await get(want, page.offset + read);
    for (const r of rows) if (!seen.has(r.id)) { seen.add(r.id); out.push(r); }
    read += rows.length;
    if (rows.length < want) break;
  }
  return out;
}
