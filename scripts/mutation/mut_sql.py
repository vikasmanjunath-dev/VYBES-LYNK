#!/usr/bin/env python3
"""Mutation test for the SQL layer. Each mutant changes ONE line of the migration that holds the function's FINAL definition,
re-applies every migration to a throw-away PostgreSQL 16 and runs tests.sql + g1.sql + g2.sql. A mutant is KILLED when a test fails.
Usage: python3 scripts/mutation/mut_sql.py [--only M3,N1]      -> docs/audit-evidence/mutation-sql.txt
"""
import subprocess, sys, os, time
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MIG = f'{ROOT}/supabase/migrations'; T = f'{ROOT}/supabase/tests'
I, G1A, G1B, G2A, G2B, G3 = ('20260101000000_init.sql', '20261111000000_g1_sanctions_signup.sql', '20261111000100_g1_privacy_storage.sql',
                         '20261112000000_g2_performance.sql', '20261112000100_g2_privacy_abuse.sql', '20261113000000_g3_abuse_retention.sql')
M = [
 # --- the 12 mutants of the audit, re-pointed at the migration that holds the final definition ---
 ('M1 request rate limit >= -> >', 'auto', "request_log\n       where user_id = me and created_at > now() - interval '1 hour') >= v_limit", "request_log\n       where user_id = me and created_at > now() - interval '1 hour') > v_limit"),
 ('M2 respond_request: anyone may respond', 'auto', "if not found or v_row.receiver_id <> me then raise exception 'not_found'; end if;\n  if private.is_blocked_pair", "if not found then raise exception 'not_found'; end if;\n  if private.is_blocked_pair"),
 ('M3 message rate limit 30 -> 3000', 'auto', "interval '1 minute') >= 30 then", "interval '1 minute') >= 3000 then"),
 ('M4 send_request ignores blocks', 'auto', "or private.is_blocked_pair(me, p_receiver) or private.is_restricted(p_receiver) then\n    raise exception 'unavailable'", "or private.is_restricted(p_receiver) then\n    raise exception 'unavailable'"),
 ('M5 campus bounds: south check loosened', 'auto', "if p_lat < (b ->> 'south')::float8 or", "if p_lat < (b ->> 'south')::float8 - 5 or"),
 ('M6 contacts: pending counts as connected', 'auto', "where status = 'accepted'\n       and least(requester_id, receiver_id) = least(me, p_other)", "where status in ('accepted','pending')\n       and least(requester_id, receiver_id) = least(me, p_other)"),
 ('M7 admin_act: no admin check', 'auto', "if not private.is_admin(me) then raise exception 'forbidden'; end if;\n  select * into v_r", "select * into v_r"),
 ('M8 decline cooldown inverted', 'auto', "and v_existing.updated_at > now() - v_cooldown then", "and v_existing.updated_at < now() - v_cooldown then"),
 ('M9a ghost mode stores coordinates (RPC only; EQUIVALENT: presence_guard trigger still nulls them)', 'auto', "update public.presence set is_live = true, lat = null, lng = null, last_seen = now() where user_id = me;\n    return 'ok';", "update public.presence set is_live = true, lat = round(p_lat::numeric,4)::float8, lng = round(p_lng::numeric,4)::float8, last_seen = now() where user_id = me;\n    return 'ok';"),
 ('M9b ghost coordinates: presence_guard ignores ghost AND rpc stores them', 'auto', "update public.presence set is_live = true, lat = null, lng = null, last_seen = now() where user_id = me;\n    return 'ok';", "update public.presence set is_live = true, lat = round(p_lat::numeric,4)::float8, lng = round(p_lng::numeric,4)::float8, last_seen = now() where user_id = me;\n    return 'ok';", ("if not new.is_live or new.ghost then", "if not new.is_live then")),
 ('M10 position rounding removed', 'auto', "lat = round(p_lat::numeric, 4)::float8,\n         lng = round(p_lng::numeric, 4)::float8,", "lat = p_lat,\n         lng = p_lng,"),
 ('M11 report rate limit disabled', 'auto', ">= v_limit then\n    raise exception 'rate_limited';", ">= 99999 then\n    raise exception 'rate_limited';"),
 ('M12 presence without consent', 'auto', "if not exists (select 1 from public.profile_private where user_id = me and location_consent_at is not null) then\n    raise exception 'consent_required';\n  end if;", ""),
 # --- Group 1 ---
 ('N1 sign-up: banned USN may return', 'auto', "if found and (v_tomb.until is null or v_tomb.until > now()) then", "if false and (v_tomb.until is null or v_tomb.until > now()) then"),
 ('N2 sign-up: unknown verification mode fails open', 'auto', "  else\n    select * into v_roster from private.usn_roster where usn_hash = v_hash;", "  elsif v_mode = 'roster' then\n    select * into v_roster from private.usn_roster where usn_hash = v_hash;"),
 ('N3 roster import without admin check', 'auto', "if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;", "null;"),
 ('N4 avatar URL check disabled', 'auto', "    raise exception 'invalid_avatar';", "    null;"),
 # --- Group 2 ---
 ('N5 map: blocked people still shown', 'auto', "not exists (select 1 from blk where blk.other = pr.user_id)", "true"),
 ('N6 map: banned / suspended people still shown', 'auto', "and not exists (select 1 from rst where rst.user_id = pr.user_id)", ""),
 ('N7 map: strangers get exact coordinates', 'auto', "case when vis.exact or vis.lat is null then vis.lat else round(vis.lat::numeric, cfg.dec)::float8 end", "vis.lat"),
 ('N8 map: connections-only people shown to strangers', 'auto', "(coalesce(pp.visibility, 'connections') = 'everyone'\n                         and coalesce(pr.unverified_until", "(true\n                         and coalesce(pr.unverified_until"),
 ('N9 delta: stale cursor trusted', 'auto', "v_snap := p_since is null or p_since < v_now - make_interval(secs => 2 * v_win + 30) or p_since > v_now + interval '1 minute';", "v_snap := p_since is null;"),
 ('N10 delta: every heartbeat counts as a change', 'auto', "if (new.is_live, new.ghost, new.lat, new.lng) is distinct from (old.is_live, old.ghost, old.lat, old.lng) then", "if true then"),
 ('N11 delta: gone ids not reported', 'auto', "select json_agg(m.user_id) from m where not m.is_pin", "select json_agg(m.user_id) from m where false"),
 ('N12 search: offset cap removed', 'auto', "if v_off > (private.cfg('search_max_offset') #>> '{}')::int then return; end if;", "null;"),
 ('N13 search: row budget removed', 'auto', "or v_rows + v_lim > (private.cfg('search_rows_per_hour') #>> '{}')::int then", "or false then"),
 ('N14 report: duplicate open reports allowed to crash', 'auto', "exception when unique_violation then\n  raise exception 'already_reported';", "exception when unique_violation then\n  raise exception 'something_else';"),
 ('N15 export leaks the USN hash', 'auto', "to_jsonb(p) - 'usn_hash'", "to_jsonb(p)"),
 ('N16 export rate limit removed', 'auto', "export_per_hour') #>> '{}')::int then", "export_per_hour') #>> '{}')::int + 100000 then"),
 ('N17 presence readable directly again', 'auto', "using (user_id = auth.uid());", "using (true);"),
 # --- Group 3 ---
 ('P1 R-02: foreign-key failure no longer friendly', 'auto', "exception when foreign_key_violation then\n    raise exception 'unavailable';", "exception when foreign_key_violation then\n    raise exception 'unexpected';"),
 ('P2 R-02: receiver row not locked (EXPECTED SURVIVOR: needs two sessions, proven by scripts/evidence/r02-lock.sh)', 'auto', "perform 1 from public.profiles where id = p_receiver for share;", "perform 1 from public.profiles where id = p_receiver;"),
 ('P3 S-05: cfg() serves the pepper again', G3, "'presence_unverified_minutes'])", "'presence_unverified_minutes', 'usn_pepper'])"),
 ('P4 S-05: allow-list misses a real key', G3, "'search_rows_per_hour', 'search_max_offset', 'export_per_hour', 'chat_retention_days',", "'search_rows_per_hour', 'search_max_offset', 'export_per_hour',"),
 ('P5 S-05: cfg_secret serves any key', G3, "if k <> all (array['usn_pepper']) then return null; end if;", ""),
 ('P6 S-05: pepper stays in the table after the move', G3, "  delete from private.config where key = 'usn_pepper';\n  return 'moved';", "  return 'moved';"),
 ('P7 Sa-06: bidi overrides not stripped', G3, "\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u206F", "\\u200B-\\u200F\\u2060-\\u206F"),
 ('P8 Sa-06: zero-width space not stripped', G3, "\\u00AD\\u061C\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u206F\\uFEFF\\uFFF9-\\uFFFB]', '', 'g'),\n      case", "\\u00AD\\u061C\\u200C-\\u200F\\u202A-\\u202E\\u2060-\\u206F\\uFEFF\\uFFF9-\\uFFFB]', '', 'g'),\n      case"),
 ('P9 Sa-06: message trigger not installed', G3, "create trigger messages_clean before insert on public.messages for each row execute function private.clean_message();", ""),
 ('P10 Sa-06: empty-after-cleaning message accepted by trigger', G3, "if char_length(new.body) not between 1 and 1000 then raise exception 'invalid_message'; end if;", ""),
 ('P11 Sa-06: profile names not cleaned', G3, "new.full_name := regexp_replace(trim(private.clean_text(new.full_name, false)), '\\s+', ' ', 'g');", "new.full_name := regexp_replace(trim(new.full_name), '\\s+', ' ', 'g');"),
 ('P12 Sa-05: teleport never flagged', G3, "and v_d / v_dt > (private.cfg('presence_max_speed_mps') #>> '{}')::float8 then", "and v_d / v_dt > 1e12 then"),
 ('P13 Sa-05: GPS noise flagged (no minimum jump)', G3, "if v_d > (private.cfg('presence_min_jump_m') #>> '{}')::float8", "if v_d > 0"),
 ('P15 Sa-05: unverified people still shown to strangers', G3, "\n                         and coalesce(pr.unverified_until, '-infinity') <= now()))))", "))))"),
 ('P16 R-05: request_log not pruned', G3, "  delete from private.request_log where created_at < now() - interval '2 days';", ""),
 ('P17 P-05: chat retention not enforced', G3, "delete from public.messages where created_at < now() - make_interval(days => v_days);", "null;"),
 ('P18 P-05: retention 0 deletes everything', G3, "if v_days is not null and v_days > 0 then", "if v_days is not null and v_days >= 0 then"),
]
only = set((sys.argv[sys.argv.index('--only') + 1]).split(',')) if '--only' in sys.argv else None
PGBIN = os.environ.get('PGBIN', '/usr/lib/postgresql/16/bin'); DIR = '/tmp/vl-mut2'; PORT = 54343
RUN = ['runuser', '-u', 'postgres', '--'] if os.getuid() == 0 else []
def sh(cmd, **k): return subprocess.run(RUN + cmd, capture_output=True, text=True, **k)
sh([f'{PGBIN}/pg_ctl', '-D', f'{DIR}/data', '-m', 'immediate', 'stop'])
subprocess.run(['rm', '-rf', DIR]); os.makedirs(DIR); subprocess.run(['chown', 'postgres', DIR])
sh([f'{PGBIN}/initdb', '-E', 'UTF8', '--locale=C.UTF-8', '-D', f'{DIR}/data', '-A', 'trust', '-U', 'postgres'])
sh([f'{PGBIN}/pg_ctl', '-D', f'{DIR}/data', '-o', f"-p {PORT} -k {DIR} -c listen_addresses=''", '-l', f'{DIR}/log', '-w', 'start'])
def psql(db, f=None, c=None):
    a = [f'{PGBIN}/psql', '-h', DIR, '-p', str(PORT), '-U', 'postgres', '-d', db, '-v', 'ON_ERROR_STOP=1', '-q', '-o', '/dev/null']
    return RUN and subprocess.run(RUN + a + (['-f', f] if f else ['-c', c]), capture_output=True, text=True, cwd=T) or subprocess.run(a + (['-f', f] if f else ['-c', c]), capture_output=True, text=True, cwd=T)
files = sorted(os.listdir(MIG)); orig = {f: open(f'{MIG}/{f}').read() for f in files}
out, res = [], []
for i, mt in enumerate(M):
    name, f, a, b = mt[:4]; extra = mt[4] if len(mt) > 4 else None
    if f == 'auto': f = ([x for x in files if a in orig[x]] or [I])[-1]   # the final definition: later migrations supersede earlier ones
    key = name.split()[0]
    if only and key not in only: continue
    if orig[f].count(a) != 1 or (extra and sum(orig[x].count(extra[0]) for x in files if x != f) != 1): res.append((name, 'NOT APPLIED (pattern found %d times)' % orig[f].count(a))); print(res[-1], flush=True); continue
    t0 = time.time(); db = f'm{i}'
    sh([f'{PGBIN}/createdb', '-h', DIR, '-p', str(PORT), '-U', 'postgres', db])
    ok = psql(db, f=f'{T}/shim.sql').returncode == 0
    for fn in files:
        src = orig[fn].replace(a, b) if fn == f else orig[fn]
        if extra and extra[0] in orig[fn] and fn != f: src = src.replace(*extra)
        open('/tmp/_mut.sql', 'w').write(src); os.chmod('/tmp/_mut.sql', 0o644)
        r = psql(db, f='/tmp/_mut.sql'); ok = ok and r.returncode == 0
    killed = False; why = ''
    if not ok: killed, why = True, 'migration failed to apply'
    else:
        for t in ('tests.sql', 'g1.sql', 'g2.sql', 'g3.sql'):
            r = psql(db, f=f'{T}/{t}')
            if r.returncode != 0:
                killed = True; why = next((l for l in r.stderr.splitlines() if 'ERROR' in l or 'FATAL' in l), '?').split('ERROR:')[-1].strip()[:110]; break
    res.append((name, ('KILLED by ' + t + ': ' + why) if killed else 'SURVIVED (all tests pass)'))
    print(res[-1], f'{time.time()-t0:.0f}s', flush=True)
    sh([f'{PGBIN}/dropdb', '-h', DIR, '-p', str(PORT), '-U', 'postgres', '--force', db])
sh([f'{PGBIN}/pg_ctl', '-D', f'{DIR}/data', '-m', 'immediate', 'stop'])
k = sum(1 for _, s in res if s.startswith('KILLED')); n = len(res)
lines = [f'# SQL mutation test, {time.strftime("%F")}: killed {k} of {n}'] + [f'{s[:70]:70s} {r}' for s, r in res]
if not only: open(f'{ROOT}/docs/audit-evidence/mutation-sql.txt', 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines))
