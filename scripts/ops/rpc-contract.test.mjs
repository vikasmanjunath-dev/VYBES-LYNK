// The client and the SQL must agree on every RPC: it exists, no unknown argument, no required argument missing.
// Uses docs/reference/RPC_REFERENCE.md, which `npm run docs:check` / `docs:gen` build from the migrations.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Splits on top-level commas only. */
function parts(text) {
  const out = []; let depth = 0, cur = '';
  for (const c of text) {
    if ('([{'.includes(c)) depth++;
    if (')]}'.includes(c)) depth--;
    if (c === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += c;
  }
  return [...out, cur].map((x) => x.trim()).filter(Boolean);
}

function sqlFunctions() {
  const md = readFileSync('docs/reference/RPC_REFERENCE.md', 'utf8').split('## Private helpers')[0];
  return new Map([...md.matchAll(/^\| `(\w+)` \| `([^`]*)` \|/gm)].map(([, name, args]) => [name,
    args === '-' ? [] : parts(args).map((a) => ({ name: a.split(/\s+/)[0], optional: /\sdefault\s/i.test(a) }))]));
}

function clientCalls() {
  const src = readFileSync('src/lib/api/supabaseApi.ts', 'utf8');
  return [...src.matchAll(/\.rpc\(\s*'(\w+)'\s*/g)].map((m) => {
    let i = m.index + m[0].length;
    if (src[i] !== ',') return { name: m[1], keys: [] };
    i = src.indexOf('{', i);
    let depth = 0, j = i;
    do { depth += src[j] === '{' ? 1 : src[j] === '}' ? -1 : 0; j++; } while (depth > 0);
    return { name: m[1], keys: parts(src.slice(i + 1, j - 1)).map((p) => /^(\w+)/.exec(p)?.[1] ?? p) };
  });
}

describe('RPC contract', () => {
  const fns = sqlFunctions();
  const calls = clientCalls();
  it('reads both sides', () => {
    expect(fns.size).toBeGreaterThan(150);
    expect(calls.length).toBeGreaterThan(130);
  });
  it('calls only functions that exist, with matching arguments', () => {
    const problems = calls.flatMap(({ name, keys }) => {
      const params = fns.get(name);
      if (!params) return [`${name}: no such function`];
      return [...keys.filter((k) => !params.some((p) => p.name === k)).map((k) => `${name}: unknown argument ${k}`),
        ...params.filter((p) => !p.optional && !keys.includes(p.name)).map((p) => `${name}: missing ${p.name}`)];
    });
    expect(problems).toEqual([]);
  });
});
