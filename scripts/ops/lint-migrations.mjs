#!/usr/bin/env node
// Static guard for supabase/migrations: every migration has a rollback; every SECURITY DEFINER function pins search_path;
// every new public function is revoked from public/anon and granted to authenticated; every new public table enables RLS.
// Usage: node scripts/ops/lint-migrations.mjs [--all]   (default: migrations from FIRST_STRICT onward; --all checks everything and only reports)
import { readdirSync, readFileSync, existsSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FIRST_STRICT = '20261124000000';

const strip = (sql) => sql.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');

/** Returns a list of problems for one migration's SQL text. Pure, so it is unit-tested. */
export function lintSql(file, raw, known = new Set(), indexed = new Set()) {
  const sql = strip(raw);
  const dropped = new Set([...sql.matchAll(/drop\s+function\s+(?:if\s+exists\s+)?public\.([a-z0-9_]+)/gi)].map((x) => x[1]));
  const problems = [];
  // Function names named by REVOKE (from public/anon) and by GRANT EXECUTE (to authenticated) statements; one statement may list several.
  const names = (stmt) => new Set([...stmt.matchAll(/public\.([a-z0-9_]+)\s*\(/gi)].map((x) => x[1]));
  const revoked = new Set(); const granted = new Set();
  for (const m of sql.matchAll(/revoke\s+(?:all|execute)[^;]*?on\s+function([^;]*?)\bfrom\b([^;]*);/gi)) if (/\b(public|anon)\b/i.test(m[2])) names(m[1]).forEach((n) => revoked.add(n));
  for (const m of sql.matchAll(/grant\s+execute\s+on\s+function([^;]*?)\bto\b([^;]*);/gi)) if (/authenticated|service_role/i.test(m[2])) names(m[1]).forEach((n) => granted.add(n));
  const fnRe = /create\s+(?:or\s+replace\s+)?function\s+(public|private)\.([a-z0-9_]+)\s*\(([\s\S]*?)\)\s*returns\s+([\s\S]*?)\s+(?:language|as\s*\$)/gi;
  for (const m of sql.matchAll(fnRe)) {
    const [, schema, name, , ret] = m;
    const head = sql.slice(m.index, m.index + 900);
    const isTrigger = /^trigger\b/i.test(ret.trim());
    if (/security\s+definer/i.test(head) && !/set\s+search_path/i.test(head)) problems.push(`${file}: ${schema}.${name} is SECURITY DEFINER without set search_path`);
    // Re-defining a function that already exists (same signature, no DROP) keeps its earlier grants, so only new or dropped-and-recreated ones are checked.
    if (schema === 'public' && !isTrigger && (!known.has(name) || dropped.has(name))) {
      if (!revoked.has(name)) problems.push(`${file}: public.${name} is not revoked from public/anon`);
      if (!granted.has(name)) problems.push(`${file}: public.${name} is not granted to authenticated`);
    }
  }
  for (const m of sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-z0-9_]+)/gi)) {
    const t = m[1];
    if (!new RegExp(`alter\\s+table\\s+public\\.${t}\\s+enable\\s+row\\s+level\\s+security`, 'i').test(sql)) problems.push(`${file}: public.${t} does not enable row level security`);
  }
  if (known) for (const m of sql.matchAll(/create\s+(?:or\s+replace\s+)?function\s+public\.([a-z0-9_]+)/gi)) known.add(m[1]);
  // Foreign-key columns of a new table need an index that leads with them (deletes cascade through them), unless the column starts the primary key or a unique constraint.
  for (const m of sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-z0-9_]+)\s*\(([\s\S]*?)\n\);/gi)) {
    const [, table, body] = m;
    const pk = /primary\s+key\s*\(\s*([a-z0-9_]+)/i.exec(body)?.[1];
    const uniq = [...body.matchAll(/unique\s*\(\s*([a-z0-9_]+)/gi)].map((x) => x[1]);
    for (const col of body.matchAll(/^\s*([a-z0-9_]+)\s+[a-z0-9_() ,]*?references\s+/gim)) {
      const c = col[1];
      const inline = new RegExp(`^\\s*${c}\\s+[^,\\n]*(primary\\s+key|unique)`, 'im').test(body);
      const idx = indexed.has(`${table}.${c}`);
      if (!inline && !idx && pk !== c && !uniq.includes(c)) problems.push(`${file}: public.${table}.${c} is a foreign key without a leading index`);
    }
  }
  return problems;
}

/** `table.column` for every index (in any migration) that leads with that column. */
export function leadingIndexes(texts) {
  const out = new Set();
  for (const t of texts) for (const m of strip(t).matchAll(/create\s+(?:unique\s+)?index[^;]*?on\s+public\.([a-z0-9_]+)\s*(?:using\s+\w+\s*)?\(\s*([a-z0-9_]+)/gi)) out.add(`${m[1]}.${m[2]}`);
  return out;
}

export function lintDir(dir, rollbackDir, { all = false } = {}) {
  const problems = [];
  const indexed = leadingIndexes(readdirSync(dir).filter((x) => x.endsWith('.sql')).map((f) => readFileSync(join(dir, f), 'utf8')));
  const known = new Set();
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    const text = readFileSync(join(dir, f), 'utf8');
    if (!all && f.slice(0, 14) < FIRST_STRICT) { lintSql(f, text, known, indexed); continue; }
    if (!existsSync(join(rollbackDir, f.replace(/\.sql$/, '.down.sql')))) problems.push(`${f}: no rollback in supabase/rollbacks`);
    problems.push(...lintSql(f, text, known, indexed));
  }
  return problems;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {   // realpath: a symlinked folder must not skip the lint
  const all = process.argv.includes('--all');
  const p = lintDir('supabase/migrations', 'supabase/rollbacks', { all });
  if (p.length) { console.error(p.join('\n')); console.error(`\n${p.length} problem(s)`); process.exit(all ? 0 : 1); }
  console.log(`migration lint ok (${all ? 'all' : 'from ' + FIRST_STRICT})`);
}
