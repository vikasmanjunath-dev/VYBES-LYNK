import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { leadingIndexes, lintDir, lintSql } from './lint-migrations.mjs';

const GOOD = `create table public.t (id int); alter table public.t enable row level security;
create function public.f(p int) returns int language sql security definer set search_path = '' as $$ select 1 $$;
revoke all on function public.f(int) from public, anon;
grant execute on function public.f(int) to authenticated;`;

describe('migration lint', () => {
  it('accepts a correct migration', () => expect(lintSql('a.sql', GOOD)).toEqual([]));
  it('flags a missing search_path, revoke, grant and RLS', () => {
    const bad = `create table public.t (id int);
create function public.f(p int) returns int language sql security definer as $$ select 1 $$;`;
    const p = lintSql('a.sql', bad).join('\n');
    expect(p).toMatch(/SECURITY DEFINER without set search_path/);
    expect(p).toMatch(/f is not revoked/);
    expect(p).toMatch(/f is not granted/);
    expect(p).toMatch(/public\.t does not enable row level security/);
  });
  it('accepts several functions in one statement and ignores comments', () => {
    const sql = `-- create function public.ghost(a int) returns int language sql as $$ $$;
create function public.a() returns int language sql as $$ select 1 $$;
create function public.b() returns int language sql as $$ select 2 $$;
revoke all on function public.a(), public.b() from public, anon;
grant execute on function public.a(), public.b() to authenticated;`;
    expect(lintSql('a.sql', sql)).toEqual([]);
  });
  it('does not re-check grants for a redefined function unless it was dropped first', () => {
    const redefine = `create or replace function public.f(p int) returns int language sql as $$ select 3 $$;`;
    expect(lintSql('b.sql', redefine, new Set(['f']))).toEqual([]);
    expect(lintSql('b.sql', `drop function public.f(int);\n${redefine}`, new Set(['f'])).length).toBe(2);
  });
  it('flags a foreign key without a leading index, but not a primary-key lead or an indexed one', () => {
    const t = `create table public.x (
  a uuid not null references public.p (id) on delete cascade,
  b uuid not null references public.p (id) on delete cascade,
  c uuid not null references public.p (id) on delete cascade,
  primary key (a, b)
);
alter table public.x enable row level security;`;
    expect(lintSql('a.sql', t).join('\n')).toMatch(/x\.c is a foreign key without a leading index/);
    expect(lintSql('a.sql', t).filter((m) => /foreign key/.test(m))).toHaveLength(2); // b and c
    const idx = leadingIndexes([`create index i on public.x (b, a); create index j on public.x using btree (c);`]);
    expect(lintSql('a.sql', t, new Set(), idx)).toEqual([]);
  });
  it('the real migrations from 20261124 onward pass', () => expect(lintDir('supabase/migrations', 'supabase/rollbacks')).toEqual([]));
});

describe('command line', () => {
  it('still runs when the project folder has a space in its name', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vl lint '));
    mkdirSync(join(dir, 'supabase/migrations'), { recursive: true });
    mkdirSync(join(dir, 'supabase/rollbacks'));
    copyFileSync('scripts/ops/lint-migrations.mjs', join(dir, 'lint.mjs'));
    const out = execFileSync('node', [join(dir, 'lint.mjs')], { cwd: dir }).toString();
    rmSync(dir, { recursive: true, force: true });
    expect(out).toContain('migration lint ok');
  });
});
