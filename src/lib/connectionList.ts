/** The dashboard list: people with unread messages first (order otherwise unchanged), filtered by name once the list is long. */
export function arrangeConnections<T>(list: T[], otherId: (c: T) => string, name: (id: string) => string, unread: Record<string, number>, query: string): T[] {
  const q = query.trim().toLowerCase();
  const found = q ? list.filter((c) => name(otherId(c)).toLowerCase().includes(q)) : list;
  return [...found.filter((c) => unread[otherId(c)]), ...found.filter((c) => !unread[otherId(c)])];
}
