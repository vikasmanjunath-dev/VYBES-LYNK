#!/usr/bin/env bash
# Runs the migration + SQL tests against a throwaway local Postgres 16 cluster.
set -euo pipefail
cd "$(dirname "$0")"
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}
DIR=/tmp/vl-pg-test
PORT=54329
RUN="runuser -u postgres --"
[ "$(id -u)" = 0 ] || RUN=""

cleanup() { $RUN $PGBIN/pg_ctl -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; }
trap cleanup EXIT
cleanup
rm -rf "$DIR"; mkdir -p "$DIR"; chown postgres "$DIR" 2>/dev/null || true
$RUN $PGBIN/initdb -E UTF8 --locale=C.UTF-8 -D "$DIR/data" -A trust -U postgres >/dev/null
$RUN $PGBIN/pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
PSQL="$RUN $PGBIN/psql -h $DIR -p $PORT -U postgres -d postgres -v ON_ERROR_STOP=1 -q -o /dev/null"
$PSQL < shim.sql
for f in ../migrations/*.sql; do $PSQL < "$f"; done
$PSQL < tests.sql
$PSQL < g1.sql
$PSQL < g2.sql
$PSQL < g3.sql
$PSQL < p1.sql
$PSQL < p2.sql
$PSQL < p3.sql
$PSQL < p4.sql
$PSQL < p6.sql
$PSQL < p8.sql
$PSQL < p9.sql
$PSQL < p10.sql
$PSQL < p11.sql
$PSQL < p12.sql
$PSQL < p13.sql
$PSQL < p14.sql
$PSQL < p15.sql
$PSQL < p16.sql
$PSQL < p17.sql
$PSQL < p18.sql
$PSQL < p19.sql
$PSQL < p20.sql
$PSQL < p21.sql
$PSQL < p22.sql
$PSQL < p23.sql
$PSQL < p24.sql
$PSQL < p25.sql
$PSQL < p26.sql
$PSQL < p27.sql
$PSQL < p28.sql
$PSQL < p29.sql
$PSQL < p30.sql
$PSQL < p31.sql
$PSQL < p32.sql
$PSQL < p33.sql
$PSQL < p34.sql
$PSQL < p35.sql
$PSQL < p36.sql
$PSQL < p37.sql
$PSQL < p38.sql
$PSQL < p39.sql
$PSQL < p40.sql
$PSQL < p41.sql
$PSQL < p42.sql
$PSQL < p43.sql
$PSQL < p44.sql
$PSQL < p45.sql
$PSQL < p46.sql
$PSQL < p47.sql

# --- seed check: fresh database, migration + seed, then sanity checks ---
$RUN $PGBIN/createdb -h $DIR -p $PORT -U postgres seedcheck
SEEDPSQL="$RUN $PGBIN/psql -h $DIR -p $PORT -U postgres -d seedcheck -v ON_ERROR_STOP=1 -q -o /dev/null"
$SEEDPSQL < shim.sql
for f in ../migrations/*.sql; do $SEEDPSQL < "$f"; done
# S-09: the seed must refuse (a) without the explicit opt-in and (b) on a database that already has a real account
PLAIN="$SEEDPSQL"
seed_opt_in() { { echo "set vl.allow_seed = 'yes';"; cat ../seed.sql; } | $SEEDPSQL; }
if $PLAIN < ../seed.sql 2>/dev/null; then echo "SEED GUARD FAILED: seed ran without vl.allow_seed"; exit 1; fi
$PLAIN -c "set session_replication_role = replica; insert into auth.users (id, email) values ('11111111-1111-4111-8111-111111111111', 'real.student@college.edu')"
if seed_opt_in 2>/dev/null; then echo "SEED GUARD FAILED: seed ran on a database with a real account"; exit 1; fi
$PLAIN -c "set session_replication_role = replica; delete from auth.users where id = '11111111-1111-4111-8111-111111111111'"
echo "ok - seed refuses without opt-in and on a database with real accounts"
seed_opt_in
seed_opt_in   # must be re-runnable
$SEEDPSQL <<'SQL'
do $$
declare n int; live int; inside int;
begin
  select count(*) into n from public.profiles where is_demo;
  if n <> 30 then raise exception 'seed: expected 30 demo profiles, got %', n; end if;
  select count(*) into live from public.presence where is_live and lat is not null;
  if live <> 24 then raise exception 'seed: expected 24 live, got %', live; end if;
  select count(*) into inside from public.presence p, private.config c
   where c.key = 'campus_bounds' and p.lat between (c.value->>'south')::float8 and (c.value->>'north')::float8
     and p.lng between (c.value->>'west')::float8 and (c.value->>'east')::float8;
  if inside <> 24 then raise exception 'seed: % positions are outside the campus', 24 - inside; end if;
  perform private.demo_presence_tick();
  select count(*) into inside from public.presence p, private.config c
   where p.lat is not null and c.key = 'campus_bounds' and p.lat between (c.value->>'south')::float8 and (c.value->>'north')::float8
     and p.lng between (c.value->>'west')::float8 and (c.value->>'east')::float8;
  if inside <> 24 then raise exception 'seed: tick moved someone outside the campus'; end if;
  raise notice 'ok - seed: 30 demo students, 24 live, all inside campus, tick keeps them inside';
end $$;
SQL
# --- deployed-database audit: migrations only (no seed) must pass supabase/verify/remote_audit.sql; the seeded database must be refused ---
$RUN $PGBIN/createdb -h $DIR -p $PORT -U postgres auditdb
AUD="$RUN $PGBIN/psql -h $DIR -p $PORT -U postgres -d auditdb -v ON_ERROR_STOP=1 -q"
$AUD -o /dev/null < shim.sql
for f in ../migrations/*.sql; do $AUD -o /dev/null < "$f"; done
$AUD < ../verify/remote_audit.sql 2>&1 | grep -E "FAIL|audited|passed|ERROR" || true
$AUD -o /dev/null < ../verify/remote_audit.sql 2>/dev/null || { echo "AUDIT FAILED on a migrations-only database"; $AUD < ../verify/remote_audit.sql 2>&1 | grep -E "FAIL|ERROR" | head -20; exit 1; }
# the audit must also catch a launch database that lost one of the safety objects (checked inside a rolled-back change)
BROKEN=$( { echo "begin; drop trigger push_on_report on public.reports;"; cat ../verify/remote_audit.sql; } | $AUD -o /dev/null 2>&1 || true)
echo "$BROKEN" | grep -q "not alerted to new reports" || { echo "AUDIT FAILED: it did not notice a missing report alert"; exit 1; }
if $SEEDPSQL < ../verify/remote_audit.sql 2>/dev/null; then echo "AUDIT FAILED: it accepted a database with demo profiles"; exit 1; fi
echo "ok - remote audit passes on migrations only and refuses a seeded database"
# the post-apply smoke test the owner runs on live: its success is an error that says SMOKE_OK, and it keeps nothing
SMOKE=$($AUD -o /dev/null < ../verify/remote_smoke.sql 2>&1 || true)
case "$SMOKE" in *"SMOKE_OK "*) echo "ok - remote smoke test passes on migrations only";; *) echo "SMOKE FAILED: $SMOKE"; exit 1;; esac
# --- migration round trip: up twice (idempotent) then down must equal the init-only schema ---
for db in rt_init rt_cycle; do
  $RUN $PGBIN/createdb -h $DIR -p $PORT -U postgres $db
  P="$RUN $PGBIN/psql -h $DIR -p $PORT -U postgres -d $db -v ON_ERROR_STOP=1 -q -o /dev/null"
  $P < shim.sql
  $P < ../migrations/20260101000000_init.sql
done
RT="$RUN $PGBIN/psql -h $DIR -p $PORT -U postgres -d rt_cycle -v ON_ERROR_STOP=1 -q -o /dev/null"
for f in $(ls ../migrations/*.sql | grep -v 20260101000000_init); do $RT < "$f" 2>/dev/null || { echo "UP FAILED: $f"; exit 1; }; done   # every migration applies in order
for f in ../migrations/2026111*.sql; do $RT < "$f" 2>/dev/null || { echo "RE-RUN FAILED (idempotency): $f"; exit 1; }; done   # the early ones re-run cleanly
for f in $(ls ../rollbacks/*.down.sql | sort -r); do $RT < "$f" 2>/dev/null; done
for db in rt_init rt_cycle; do
  $RUN $PGBIN/pg_dump -h $DIR -p $PORT -U postgres -s -d $db | grep -v '^--' | grep -v '^$' | grep -v 'restrict' | sort > $DIR/$db.sql
done
if ! diff -u $DIR/rt_init.sql $DIR/rt_cycle.sql > $DIR/rt.diff; then echo "ROUND TRIP FAILED: up+down differs from init-only schema"; head -60 $DIR/rt.diff; exit 1; fi
echo "ok - migrations are idempotent and their down scripts restore the init schema"
echo "SQL TESTS PASSED"
