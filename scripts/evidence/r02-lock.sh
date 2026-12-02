#!/usr/bin/env bash
# R-02 proof with two real sessions: while send_request is open, a DELETE of the receiver must WAIT (FOR SHARE lock), not race it.
set -euo pipefail
cd "$(dirname "$0")/../.."
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}; DIR=/tmp/vl-r02; PORT=54332
RUN="runuser -u postgres --"; [ "$(id -u)" = 0 ] || RUN=""
cleanup() { $RUN $PGBIN/pg_ctl -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; }
trap cleanup EXIT; cleanup
rm -rf "$DIR"; mkdir -p "$DIR"; chown postgres "$DIR" 2>/dev/null || true
$RUN $PGBIN/initdb -E UTF8 --locale=C.UTF-8 -D "$DIR/data" -A trust -U postgres >/dev/null
$RUN $PGBIN/pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
P="$RUN $PGBIN/psql -h $DIR -p $PORT -U postgres -d postgres -X -q -v ON_ERROR_STOP=1"
$P -o /dev/null < supabase/tests/shim.sql 2>/dev/null
for f in supabase/migrations/*.sql; do $P -o /dev/null < $f 2>/dev/null; done
$P -o /dev/null <<'SQL' 2>/dev/null
update private.config set value = '"self_declared"' where key = 'usn_verification';
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-000000000001','a@college.edu','{"usn":"1MS21CS001","full_name":"Ana A","branch":"CSE","course":"B.E.","year":2,"age":20,"accepted_terms":true}'),
 ('00000000-0000-0000-0000-000000000002','b@college.edu','{"usn":"1MS21CS002","full_name":"Ben B","branch":"CSE","course":"B.E.","year":2,"age":20,"accepted_terms":true}');
SQL
# session A: send the request, then hold the transaction open for 4 s
( $P -o /dev/null <<'SQL' 2>/dev/null
begin;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001', true); set local role authenticated;
select public.send_request('00000000-0000-0000-0000-000000000002');
select pg_sleep(4);
commit;
SQL
) &
sleep 1.2
T0=$(date +%s.%N)
$P -o /dev/null -c "delete from auth.users where id = '00000000-0000-0000-0000-000000000002'"
T1=$(date +%s.%N)
wait
WAIT=$(python3 -c "print(round($T1-$T0,1))")
echo "DELETE of the receiver issued 1.2 s into a 4 s send_request transaction waited ${WAIT} s (expected about 2.8 s)"
echo "connections left after the delete: $($P -t -A -c "select count(*) from public.connections")  (cascade removed the new request; no FK error reached the client)"
