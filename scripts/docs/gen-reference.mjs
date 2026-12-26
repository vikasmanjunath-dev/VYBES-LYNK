// Generates docs/reference/*.md from the source of truth (migrations, router, errors, env, tests). Run: npm run docs:gen
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = join(root, 'docs/reference');
mkdirSync(out, { recursive: true });
const rd = (p) => readFileSync(join(root, p), 'utf8');
const ls = (p) => (existsSync(join(root, p)) ? readdirSync(join(root, p)).sort() : []);
const HEAD = (t, src) => `# ${t}\n\n> Generated from ${src} by \`npm run docs:gen\`. Do not edit by hand; change the source and regenerate.\n\n`;
const esc = (s) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
const w = (f, s) => writeFileSync(join(out, f), s);

// ---------- migrations ----------
const migs = ls('supabase/migrations').filter((f) => f.endsWith('.sql'));
const migSql = migs.map((f) => ({ f, sql: rd('supabase/migrations/' + f) }));
let m = HEAD('Migration history', 'supabase/migrations/*.sql') + '| # | File | Purpose (first comment line) | Tables created | Functions | Rollback |\n|---|---|---|---|---|---|\n';
migSql.forEach(({ f, sql }, i) => {
  const first = (sql.split('\n').find((l) => l.startsWith('--')) ?? '').replace(/^--\s*/, '');
  const t = [...sql.matchAll(/create table (?:if not exists )?([a-z_.]+)/gi)].map((x) => x[1]);
  const fn = new Set([...sql.matchAll(/create or replace function ([a-z_.]+)/gi)].map((x) => x[1]));
  const rb = existsSync(join(root, 'supabase/rollbacks', f.replace('.sql', '.down.sql'))) ? 'yes' : 'no';
  m += `| ${i + 1} | \`${f}\` | ${esc(first)} | ${t.length ? t.map((x) => '`' + x + '`').join(', ') : '-'} | ${fn.size} | ${rb} |\n`;
});
w('MIGRATIONS.md', m);

// ---------- tables ----------
const tables = new Map();
for (const { f, sql } of migSql) {
  for (const x of sql.matchAll(/create table (?:if not exists )?([a-z_]+\.[a-z_]+|[a-z_]+)\s*\(([\s\S]*?)\n\);/gi)) {
    const name = x[1].includes('.') ? x[1] : 'public.' + x[1];
    const cols = x[2].split('\n').map((l) => l.trim().replace(/,$/, '')).filter((l) => l && !l.startsWith('--') && !/^(constraint|primary key|unique|check|foreign)/i.test(l));
    tables.set(name, { f, cols });
  }
  for (const x of sql.matchAll(/alter table (?:if exists )?(?:only )?([a-z_.]+)\s+add column (?:if not exists )?([a-z_]+)\s+([^;]+);/gi)) {
    const name = x[1].includes('.') ? x[1] : 'public.' + x[1];
    const t = tables.get(name); if (t) t.cols.push(`${x[2]} ${x[3].trim()}  -- added in ${f}`);
  }
}
const rls = new Set(), pol = new Map();
for (const { sql } of migSql) {
  for (const x of sql.matchAll(/alter table ([a-z_.]+) enable row level security/gi)) rls.add(x[1].includes('.') ? x[1] : 'public.' + x[1]);
  for (const x of sql.matchAll(/create policy "?([^"\s]+)"?\s+on ([a-z_.]+)\s+(?:as \w+\s+)?for (\w+)/gi)) {
    const n = x[2].includes('.') ? x[2] : 'public.' + x[2];
    if (!pol.has(n)) pol.set(n, []); pol.get(n).push(`${x[1]} (${x[3]})`);
  }
}
let d = HEAD('Database reference', 'supabase/migrations/*.sql') + `${tables.size} tables. RLS is enabled on every table in \`public\`; tables with no policy are reachable only through SECURITY DEFINER functions.\n\n`;
for (const [name, { f, cols }] of [...tables].sort()) {
  d += `## \`${name}\`\n\nCreated in \`${f}\`. RLS: ${rls.has(name) ? 'enabled' : name.startsWith('private.') ? 'n/a (private schema, not API-exposed)' : '**check**'}. Policies: ${pol.get(name)?.join(', ') ?? 'none (RPC-only)'}.\n\n| Column definition |\n|---|\n${cols.map((c) => `| \`${esc(c)}\` |`).join('\n')}\n\n`;
}
w('DATABASE.md', d);

// ---------- RPC / function reference (latest definition wins) ----------
const fns = new Map();
for (const { f, sql } of migSql) {
  // creations and drops in file order: a function dropped and not created again is gone
  const events = [...sql.matchAll(/create (?:or replace )?function ([a-z_]+\.[a-z_0-9]+)\s*\(([\s\S]*?)\)\s*returns\s+([\s\S]*?)\s+(?:language|as)\b/gi),
    ...sql.matchAll(/drop function (?:if exists )?([a-z_]+\.[a-z_0-9]+)/gi)].sort((m, n) => m.index - n.index);
  for (const x of events) {
    if (x[2] === undefined) { fns.delete(x[1]); continue; }
    const body = sql.slice(x.index, x.index + 900);
    fns.set(x[1], { f, args: x[2].replace(/\s+/g, ' ').trim(), ret: x[3].replace(/\s+/g, ' ').trim(), definer: /security definer/i.test(body), lead: (sql.slice(Math.max(0, x.index - 300), x.index).match(/--\s*(.+)\s*\n\s*$/) ?? [])[1] ?? '' });
  }
}
const grants = new Set();
for (const { sql } of migSql) for (const x of sql.matchAll(/grant execute on function ([a-z_.0-9]+)/gi)) grants.add(x[1]);
const pub = [...fns].filter(([n]) => n.startsWith('public.')).sort(), priv = [...fns].filter(([n]) => n.startsWith('private.')).sort();
let r = HEAD('RPC and function reference', 'supabase/migrations/*.sql') + `${pub.length} public RPCs (callable by the app as \`supabase.rpc(name)\`) and ${priv.length} private helpers (not reachable from the API). The newest definition of each function is shown.\n\n## Public RPCs\n\n| Function | Arguments | Returns | Definer | Last defined in |\n|---|---|---|---|---|\n`;
for (const [n, v] of pub) r += `| \`${n.slice(7)}\` | \`${esc(v.args) || '-'}\` | \`${esc(v.ret)}\` | ${v.definer ? 'yes' : 'no'} | \`${v.f.slice(0, 14)}\` |\n`;
r += `\n## Private helpers\n\n| Function | Arguments | Returns | Last defined in |\n|---|---|---|---|\n`;
for (const [n, v] of priv) r += `| \`${n.slice(8)}\` | \`${esc(v.args) || '-'}\` | \`${esc(v.ret)}\` | \`${v.f.slice(0, 14)}\` |\n`;
w('RPC_REFERENCE.md', r);

// ---------- routes ----------
const app = rd('src/App.tsx');
let rt = HEAD('Routes', 'src/App.tsx') + '| Path | Page | Access |\n|---|---|---|\n';
const inShell = app.indexOf('<AppShell');
for (const x of app.matchAll(/<Route path="([^"]+)" element=\{(.+?)\} \/>/g)) {
  const page = (x[2].match(/<([A-Z][A-Za-z]+Page)\b/) ?? x[2].match(/<Navigate/) ?? [])[1] ?? 'redirect';
  const pos = x.index; const gate = x[2].match(/need="(\w+)"/)?.[1];
  const access = gate === 'out' ? 'logged-out only' : gate === 'in' ? 'logged in (onboarding)' : pos > inShell && x[1] !== '*' ? 'logged in (app shell)' : 'public';
  rt += `| \`${x[1]}\` | ${page} | ${access} |\n`;
}
w('ROUTES.md', rt);

// ---------- error codes ----------
const er = rd('src/lib/errors.ts');
const codes = [...er.matchAll(/^\s+([a-z_]+): ['"`](.+)['"`],?$/gm)].map((x) => [x[1], x[2]]);
let ec = HEAD('Error codes', 'src/lib/errors.ts') + 'The server raises these as `raise exception using message = \'<code>\'`; the client maps each to a plain sentence.\n\n| Code | Message shown to the student |\n|---|---|\n';
for (const [c, mm] of codes) ec += `| \`${c}\` | ${esc(mm)} |\n`;
w('ERROR_CODES.md', ec);

// ---------- env vars ----------
const env = rd('.env.example').split('\n');
let ev = HEAD('Environment variables', '.env.example') + '| Variable | Default / example | Description |\n|---|---|---|\n', note = [];
for (const l of env) {
  if (l.startsWith('#') && !/^#\s*[A-Z_]+=/.test(l)) { const t = l.replace(/^#\s*/, '').replace(/^-+\s*|\s*-+$/g, ''); if (t) note.push(t); continue; }
  const k = l.replace(/^#\s*/, '').match(/^([A-Z][A-Z0-9_]+)=(.*)$/);
  if (k) { ev += `| \`${k[1]}\` | ${k[2] ? '`' + esc(k[2]) + '`' : '(empty)'}${l.startsWith('#') ? ' (optional, commented out)' : ''} | ${esc(note.join(' '))} |\n`; note = []; } else if (!l.trim()) note = [];
}
w('ENV_VARS.md', ev);

// ---------- tests ----------
const walk = (p, a = []) => { for (const e of ls(p)) { const q = p + '/' + e; statSync(join(root, q)).isDirectory() ? (e !== 'node_modules' && walk(q, a)) : a.push(q); } return a; };
const unit = walk('src').filter((f) => /\.test\.tsx?$/.test(f)), e2e = ls('e2e').filter((f) => f.endsWith('.spec.ts')), sqlT = ls('supabase/tests').filter((f) => /^p\d+\.sql$|^[gr]\d.*\.sql$/.test(f));
const count = (f, re) => (rd(f).match(re) ?? []).length;
let ts = HEAD('Test inventory', 'src/**/*.test.ts(x), e2e/*.spec.ts, supabase/tests/*.sql') + `| Layer | Files | Command |\n|---|---|---|\n| Unit and component (Vitest) | ${unit.length} | \`npm test\` |\n| End to end (Playwright, demo mode) | ${e2e.length} | \`npm run test:e2e\` |\n| SQL (Postgres harness) | ${sqlT.length} | \`npm run test:sql\` |\n\n## Unit and component\n\n| File | Tests |\n|---|---|\n`;
for (const f of unit) ts += `| \`${f}\` | ${count(f, /^\s*(it|test)(\.\w+)?\(/gm)} |\n`;
ts += '\n## End to end\n\n| File | Tests |\n|---|---|\n'; for (const f of e2e) ts += `| \`e2e/${f}\` | ${count('e2e/' + f, /^\s*test(\.\w+)?\(|^\s*test\(`/gm)} |\n`;
ts += '\n## SQL\n\n| File | First comment |\n|---|---|\n'; for (const f of sqlT) ts += `| \`supabase/tests/${f}\` | ${esc((rd('supabase/tests/' + f).split('\n').find((l) => l.startsWith('--')) ?? '').replace(/^--\s*/, ''))} |\n`;
w('TEST_INVENTORY.md', ts);

// ---------- code map ----------
const first = (p) => { const s = rd(p).split('\n'); const c = s.findIndex((l) => /^\s*(\/\*\*|\/\/)/.test(l)); return c < 0 ? '' : s[c].replace(/^\s*(\/\*\*|\/\/)\s*/, '').replace(/\*\/\s*$/, '').trim(); };
let cm = HEAD('Code map', 'src/**') + 'One line per module, from its leading comment where it has one.\n';
for (const dir of ['src/pages', 'src/components', 'src/components/ui', 'src/components/layout', 'src/components/map', 'src/context', 'src/hooks', 'src/lib', 'src/lib/api']) {
  const files = ls(dir).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f)); if (!files.length) continue;
  cm += `\n## \`${dir}\`\n\n| File | Lines | Note |\n|---|---|---|\n`;
  for (const f of files) cm += `| \`${f}\` | ${rd(dir + '/' + f).split('\n').length} | ${esc(first(dir + '/' + f)).slice(0, 140)} |\n`;
}
w('CODE_MAP.md', cm);
console.log('docs/reference generated:', tables.size, 'tables,', pub.length, 'public RPCs,', priv.length, 'private fns,', codes.length, 'error codes');
