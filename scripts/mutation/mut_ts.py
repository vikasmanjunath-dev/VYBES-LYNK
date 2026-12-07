#!/usr/bin/env python3
"""Mutation test for the pure TypeScript logic. Works on a throw-away copy; a mutant is KILLED when `vitest run` reports a failure.
Usage: python3 scripts/mutation/mut_ts.py     -> docs/audit-evidence/mutation-ts.txt"""
import subprocess, os, shutil, time
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); C = '/tmp/vlcopy-mut/'
M = [
 ("T1 requestMachine: pair match ignores swapped direction","src/lib/requestMachine.ts","(c.requester_id === a && c.receiver_id === b) || (c.requester_id === b && c.receiver_id === a)","(c.requester_id === a && c.receiver_id === b)"),
 ("T2 requestMachine: cooldown never applies","src/lib/requestMachine.ts","if (until > now) return { kind: 'cooldown', connection: c, until };","if (false) return { kind: 'cooldown', connection: c, until };"),
 ("T3 requestMachine: incoming/outgoing swapped","src/lib/requestMachine.ts","c.requester_id === me ? { kind: 'outgoing', connection: c } : { kind: 'incoming', connection: c }","c.requester_id === me ? { kind: 'incoming', connection: c } : { kind: 'outgoing', connection: c }"),
 ("T4 validation: password min 8 -> 4","src/lib/validation.ts","pw.length < 8","pw.length < 4"),
 ("T5 validation: age upper bound off","src/lib/validation.ts","i.age > MAX_AGE","i.age > MAX_AGE + 100"),
 ("T6 validation: unknown vibes allowed","src/lib/validation.ts","!(VIBES as readonly string[]).includes(v)","false"),
 ("T7 validation: bio limit +1000","src/lib/validation.ts","p.bio.length > MAX_BIO","p.bio.length > MAX_BIO + 1000"),
 ("T8 geo: bounds east edge exclusive","src/lib/geo.ts","lng <= b.east","lng < b.east"),
 ("T9 geo: bounds south check dropped","src/lib/geo.ts","lat >= b.south && ",""),
 ("T10 geo: rounding 4 dp -> 3 dp","src/lib/geo.ts","Math.round(n * 1e4) / 1e4","Math.round(n * 1e3) / 1e3"),
 ("T11 geo: active window boundary inclusive","src/lib/geo.ts","now - new Date(lastSeen).getTime() < windowMs","now - new Date(lastSeen).getTime() <= windowMs"),
 ("T12 filters: hidden age matches age filter","src/lib/filters.ts","if ((f.ageMin != null || f.ageMax != null) && p.age == null) return false;",""),
 ("T13 filters: age max off by one","src/lib/filters.ts","p.age > f.ageMax","p.age > f.ageMax + 1"),
 ("T14 filters: USN match becomes substring","src/lib/filters.ts","usn.toLowerCase() === q","usn.toLowerCase().includes(q)"),
 ("T15 pinStore: snapshot does not clear old pins","src/lib/pinStore.ts","r.snapshot ? new Map<string, MapPin>() : new Map(s.pins)","new Map(s.pins)"),
 ("T16 pinStore: gone ids ignored","src/lib/pinStore.ts","for (const id of r.gone) pins.delete(id);",""),
 ("T17 pinStore: forced refresh ignored","src/lib/pinStore.ts","if (force || !s.cursor ||","if (!s.cursor ||"),
 ("T18 pinStore: periodic snapshot never due","src/lib/pinStore.ts","now - s.fullAt >= fullEveryMs","false"),
 ("T19 pinStore: stale pins never expire","src/lib/pinStore.ts","now - s.syncedAt < maxAgeMs","true"),
 ("T20 throttle: leading call dropped","src/lib/throttle.ts","if (wait <= 0) { clearTimeout(timer); timer = undefined; last = Date.now(); fn(); return; }","if (wait <= 0 && last) { clearTimeout(timer); timer = undefined; last = Date.now(); fn(); return; }"),
 ("T21 throttle: trailing call dropped","src/lib/throttle.ts","if (!timer) timer = setTimeout","if (false) timer = setTimeout"),
 ("T22 errors: unknown error leaks raw message","src/lib/errors.ts","export function friendlyMessage(e: unknown): string {","export function friendlyMessage(e: unknown): string {\n  if (e instanceof Error && e.message) return e.message;"),
]
if os.path.exists(C): shutil.rmtree(C)
shutil.copytree(ROOT, C, ignore=shutil.ignore_patterns('node_modules', 'dist*', 'test-results', 'playwright-report', 'coverage', '.git'))
os.symlink(f'{ROOT}/node_modules', C + 'node_modules')
res = []
for name, f, a, b in M:
    p = C + f; src = open(p).read()
    if src.count(a) != 1: res.append((name, f'NOT APPLIED (pattern found {src.count(a)} times)')); print(res[-1], flush=True); continue
    open(p, 'w').write(src.replace(a, b)); t0 = time.time()
    r = subprocess.run('npx vitest run --reporter=dot 2>&1 | grep -E "FAIL|Tests  " | head -2', shell=True, cwd=C, capture_output=True, text=True)
    open(p, 'w').write(src)
    out = r.stdout.strip().replace('\n', ' | '); killed = 'FAIL' in out or 'failed' in out
    res.append((name, ('KILLED ' if killed else 'SURVIVED ') + out[:80])); print(res[-1], f'{time.time()-t0:.0f}s', flush=True)
k = sum(1 for _, s in res if s.startswith('KILLED'))
lines = [f'# TypeScript mutation test, {time.strftime("%F")}: killed {k} of {len(res)}'] + [f'{n[:62]:62s} {s}' for n, s in res]
open(f'{ROOT}/docs/audit-evidence/mutation-ts.txt', 'w').write('\n'.join(lines) + '\n'); print('\n'.join(lines))
