#!/usr/bin/env bash
# Map-query benchmark at 1x / 5x / 10x campus size (3,000 / 15,000 / 30,000 students, 25 % live).
# Usage: scripts/evidence/perf/run.sh before|after [clients] [seconds]     -> docs/audit-evidence/perf-<which>.txt
#   before = init schema only (the audited behaviour);  after = every migration.
# Same method as the audit: pgbench, 16 clients, per-call latency log, DB layer only (no network, no PostgREST).
set -euo pipefail
cd "$(dirname "$0")/../../.."
WHICH=${1:?before|after}; C=${2:-16}; T=${3:-12}
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}; DIR=/tmp/vl-perf-$WHICH; PORT=$([ $WHICH = before ] && echo 54340 || echo 54341)
RUN="runuser -u postgres --"; [ "$(id -u)" = 0 ] || RUN=""
OUT=docs/audit-evidence/perf-$WHICH.txt; mkdir -p docs/audit-evidence
cleanup() { $RUN $PGBIN/pg_ctl -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; }
trap cleanup EXIT; cleanup
rm -rf "$DIR"; mkdir -p "$DIR"; chown postgres "$DIR" 2>/dev/null || true
$RUN $PGBIN/initdb -E UTF8 --locale=C.UTF-8 -D "$DIR/data" -A trust -U postgres >/dev/null
$RUN $PGBIN/pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses='' -c max_connections=200" -l "$DIR/log" -w start >/dev/null
P="$RUN $PGBIN/psql -h $DIR -p $PORT -U postgres -d postgres -X -q -v ON_ERROR_STOP=1"
$P -o /dev/null < supabase/tests/shim.sql 2>/dev/null
if [ $WHICH = before ]; then $P -o /dev/null < supabase/migrations/20260101000000_init.sql 2>/dev/null
else for f in supabase/migrations/*.sql; do $P -o /dev/null < $f 2>/dev/null; done; fi
$P -o /dev/null -c "update private.config set value = '\"self_declared\"' where key = 'usn_verification'" 
$P -o /dev/null < scripts/evidence/perf/lib.sql
{ echo "# perf $WHICH  ($(date -u +%F)), $(nproc) vCPU, clients=$C, ${T}s per run, DB layer only"; } > $OUT

bench() { # name N sql
  local name=$1 n=$2 sql=$3
  rm -f /tmp/pgb_${WHICH}_$name.*
  printf '\\set u random(1000,%d)\nselect test.as_user(test.uid(:u));\n%s\n' $((999+n)) "$sql" > /tmp/pgb_${WHICH}_$name.sql; chmod a+r /tmp/pgb_${WHICH}_$name.sql
  local r; r=$(cd /tmp && $RUN $PGBIN/pgbench -h $DIR -p $PORT -U postgres -n -f /tmp/pgb_${WHICH}_$name.sql -c $C -j 2 -T $T -l --log-prefix=/tmp/pgb_${WHICH}_$name 2>&1 | grep -E "^tps|failed" | tr '\n' ' ')
  local stats; stats=$(cat /tmp/pgb_${WHICH}_$name.[0-9]* 2>/dev/null | awk '{print $3}' | sort -n | awk '{a[NR]=$1} END{if(NR) printf "n=%d p50=%.1fms p95=%.1fms p99=%.1fms", NR, a[int(NR*.5)]/1000, a[int(NR*.95)]/1000, a[int(NR*.99)]/1000}')
  echo "$name @${n} users | $r | $stats" | tee -a $OUT
}
payload() { # bytes of the JSON a client would download for one call, raw and gzipped
  local sql=$1
  $P -At -c "select test.as_user(test.uid(1000)); select coalesce(jsonb_agg(t), '[]')::text from ($sql) t;" 2>/dev/null | tail -1 > /tmp/pl_$WHICH.json
  echo "$(wc -c < /tmp/pl_$WHICH.json) raw / $(gzip -c /tmp/pl_$WHICH.json | wc -c) gzip"
}

done_users=0
for n in 3000 15000 30000; do
  $P -o /dev/null -c "select test.seed($((1000+done_users)), $((1000+n)))"; done_users=$n
  live=$($P -At -c "select count(*) from public.presence where is_live")
  echo "--- $n students, $live live" | tee -a $OUT
  $P -o /dev/null -c "analyze"
  if [ $WHICH = after ]; then   # assumption (stated in the report): 10 % of live people changed cell in the last 20 s, the rest are stationary
    $P -o /dev/null -c "update public.presence set changed_at = case when random() < 0.10 then now() - random()*interval '20 seconds' else now() - interval '30 seconds' - random()*interval '10 minutes' end where is_live"
    $P -o /dev/null -c "update public.presence set changed_at = now() - interval '1 hour' where not is_live"
  fi
  bench people $n "select count(*) from public.active_people();"
  if [ $n = 3000 ]; then
    echo "directory scrape by one signed-in student (1x campus, $n profiles): pages of 60 over every branch x year filter, as fast as possible" | tee -a $OUT
    $P -At <<'SQL' | tee -a $OUT
create temp table harvest (id uuid primary key); grant all on harvest to public;
create temp table harvest_stat (calls int, stopped text, secs numeric); grant all on harvest_stat to public;
select test.as_user(test.uid(1234));
do $$
declare t0 timestamptz := clock_timestamp(); calls int := 0; why text := 'finished all filters';
        b text; y int; off int; n int;
begin
  <<outer>> foreach b in array array['CSE','ECE','ME','CV','ISE','AIM','EEE','BT'] loop
    for y in 1..4 loop
      off := 0;
      loop
        begin
          calls := calls + 1;
          insert into harvest select id from public.search_people(null, b, null, y, null, null, null, null, 60, off) on conflict do nothing;
          get diagnostics n = row_count;
        exception when others then why := sqlerrm; exit outer;
        end;
        exit when n < 60;
        off := off + 60;
        if off > 100000 then exit; end if;
      end loop;
    end loop;
  end loop;
  insert into harvest_stat values (calls, why, round(extract(epoch from clock_timestamp() - t0)::numeric, 2));
end $$;
select '  harvested ' || (select count(*) from harvest) || ' of ' || ((select count(*) from public.profiles) - 1) || ' profiles in ' || calls || ' calls / ' || secs || ' s; stopped because: ' || stopped from harvest_stat;
SQL
    echo "payload per call @1x ($live live, viewer sees everybody):" | tee -a $OUT
    echo "  people (full rows): $(payload 'select * from public.active_people()')" | tee -a $OUT
    if [ $WHICH = after ]; then
      echo "  pins snapshot (lean): $(payload 'select * from public.active_pins(null)')" | tee -a $OUT
      echo "  pins delta 20s (lean): $(payload "select * from public.active_pins(now() - interval '20 seconds')")" | tee -a $OUT
    fi
  fi
  if [ $WHICH = after ]; then
    bench pins_snapshot $n "select count(*) from public.active_pins(null);"
    bench pins_delta $n "select count(*) from public.active_pins(now() - interval '20 seconds');"
    bench pins_count $n "select public.active_count();"
  fi
done
echo "--- messages: sender rate-limit query with 1,000,000 messages" | tee -a $OUT
$P -o /dev/null <<'SQL'
create temp table cn as select row_number() over () - 1 as rn, id, requester_id, receiver_id from public.connections where status = 'accepted';
insert into public.messages (connection_id, sender_id, body, created_at)
select c.id, case when g % 2 = 0 then c.requester_id else c.receiver_id end, 'm' || g, now() - (g % 100000) * interval '1 second'
  from generate_series(1, 1000000) g join cn c on c.rn = g % (select count(*) from cn);
analyze public.messages;
SQL
for i in 1 2 3; do
  $P -At -c "set role postgres; explain (analyze, timing off, summary on) select count(*) from public.messages where sender_id = test.uid(1500) and created_at > now() - interval '1 minute'" | grep -E "Execution Time|Scan" | tr '\n' ' ' | sed "s/^/messages rate-limit query: /" | tee -a $OUT; echo | tee -a $OUT >/dev/null
done
echo done
