import { describe, expect, it } from 'vitest';

/** The demo backend cannot catch a misspelt function or argument in the real client; this compares every call with the SQL. */
const sql = import.meta.glob('../../../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const client = (import.meta.glob('./supabaseApi.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)['./supabaseApi.ts']!;

interface Fn { args: Map<string, boolean> }   // name -> has a default

/** Splits on commas that are not inside brackets or quotes. */
function split(list: string): string[] {
  const out: string[] = [];
  let depth = 0, quote = '', from = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i]!;
    if (quote) { if (c === quote) quote = ''; }
    else if (c === "'") quote = c;
    else if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    else if (c === ',' && depth === 0) { out.push(list.slice(from, i)); from = i + 1; }
  }
  out.push(list.slice(from));
  return out.map((s) => s.trim()).filter(Boolean);
}
function closing(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if ('([{'.includes(text[i]!)) depth++;
    else if (')]}'.includes(text[i]!) && --depth === 0) return i;
  }
  return text.length;
}

function functions(): Map<string, Fn[]> {
  const found = new Map<string, Map<string, Fn>>();   // name -> overloads keyed by argument names
  for (const path of Object.keys(sql).sort()) {
    const text = sql[path]!.replace(/--.*$/gm, '');
    for (const m of text.matchAll(/(create(?:\s+or\s+replace)?|drop)\s+function\s+(?:if\s+exists\s+)?public\.(\w+)\s*\(/gi)) {
      const name = m[2]!, open = m.index! + m[0].length - 1;
      if (m[1]!.toLowerCase() === 'drop') { found.delete(name); continue; }
      const args = new Map(split(text.slice(open + 1, closing(text, open))).filter((a) => !/^out\s/i.test(a))
        .map((a) => [a.replace(/^in\s+/i, '').split(/\s+/)[0]!, /\bdefault\b|=/i.test(a)] as const));
      const same = found.get(name) ?? new Map<string, Fn>();
      same.set([...args.keys()].join(), { args });
      found.set(name, same);
    }
  }
  return new Map([...found].map(([n, o]) => [n, [...o.values()]]));
}

function calls(): { name: string; keys: string[] }[] {
  return [...client.matchAll(/\.rpc\(\s*'(\w+)'/g)].map((m) => {
    const rest = client.slice(m.index! + m[0].length);
    const open = /^\s*,\s*\{/.exec(rest);
    if (!open) return { name: m[1]!, keys: [] };
    const at = m.index! + m[0].length + open[0].length - 1;
    return { name: m[1]!, keys: split(client.slice(at + 1, closing(client, at))).filter((p) => !p.startsWith('...')).map((p) => p.split(':')[0]!.trim()) };
  });
}

describe('database functions called by the real client', () => {
  const sqlFns = functions(), used = calls();
  it('finds them', () => { expect(used.length).toBeGreaterThan(150); expect(sqlFns.size).toBeGreaterThan(150); });
  it('each exists and accepts exactly the arguments sent', () => {
    const wrong = used.filter(({ name, keys }) => !(sqlFns.get(name) ?? []).some((f) =>
      keys.every((k) => f.args.has(k)) && [...f.args].every(([a, optional]) => optional || keys.includes(a))));
    expect(wrong.map((w) => `${w.name}(${w.keys.join(', ')}) vs ${JSON.stringify((sqlFns.get(w.name) ?? []).map((f) => [...f.args.keys()]))}`)).toEqual([]);
  });
});
