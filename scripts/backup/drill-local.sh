#!/usr/bin/env bash
# Rehearsal on this machine: build a 3,000-student database, back it up (encrypted), restore into a fresh database, verify.
# -> docs/audit-evidence/restore-drill.txt.  It proves the procedure and the scripts; it is NOT the hosted Supabase restore.
set -euo pipefail
cd "$(dirname "$0")/../.."
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}; DIR=/tmp/vl-drill; PORT=54342
RUN="runuser -u postgres --"; [ "$(id -u)" = 0 ] || RUN=""
cleanup() { $RUN $PGBIN/pg_ctl -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; }
trap cleanup EXIT; cleanup; rm -rf "$DIR"; mkdir -p "$DIR/out"; chown -R postgres "$DIR" 2>/dev/null || true
$RUN $PGBIN/initdb -E UTF8 --locale=C.UTF-8 -D "$DIR/data" -A trust -U postgres >/dev/null
$RUN $PGBIN/pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
URL() { echo "postgresql://postgres@/$1?host=$DIR&port=$PORT"; }
P="$RUN $PGBIN/psql -X -q -v ON_ERROR_STOP=1 -o /dev/null"
createdb() { $RUN $PGBIN/createdb -h $DIR -p $PORT -U postgres "$1"; }
createdb source; createdb scratch
for db in source scratch; do $P "$(URL $db)" < supabase/tests/shim.sql 2>/dev/null; done
# a hosted scratch project already has these extensions (Supabase preinstalls them in "extensions")
$P "$(URL scratch)" -c "create extension pgcrypto with schema extensions; create extension pg_trgm with schema extensions;"
for f in supabase/migrations/*.sql; do $P "$(URL source)" < $f 2>/dev/null; done
$P "$(URL source)" -c "update private.config set value='\"self_declared\"' where key='usn_verification'"
$P "$(URL source)" < scripts/evidence/perf/lib.sql
$P "$(URL source)" -c "select test.seed(1000, 4000)"
$P "$(URL source)" -c "insert into public.messages (connection_id, sender_id, body) select c.id, c.requester_id, 'hello ' || g from public.connections c, generate_series(1,20) g where c.status='accepted' limit 20000"
# restore target needs the same empty schemas the dump expects (extensions etc. come from the dump)
for f in supabase/migrations/20260101000000_init.sql; do :; done
export BACKUP_PASSPHRASE="drill-only-$(date +%s)"
{
  echo "# restore drill (local rehearsal), $(date -u +%FT%TZ), $($PGBIN/postgres --version | cut -d' ' -f3)"
  echo "source: $($RUN $PGBIN/psql -h $DIR -p $PORT -U postgres -d source -Atc "select count(*) from public.profiles") students, $($RUN $PGBIN/psql -h $DIR -p $PORT -U postgres -d source -Atc "select count(*) from public.messages") messages"
  SOURCE_DB_URL="$(URL source)" PATH="$PGBIN:$PATH" runuser -u postgres -- env SOURCE_DB_URL="$(URL source)" BACKUP_PASSPHRASE="$BACKUP_PASSPHRASE" PATH="$PGBIN:$PATH" bash scripts/backup/backup.sh $DIR/out
  # a wrong passphrase must fail
  if runuser -u postgres -- env TARGET_DB_URL="$(URL scratch)" BACKUP_PASSPHRASE="wrong" PATH="$PGBIN:$PATH" bash scripts/backup/restore-drill.sh $DIR/out/*.dump.enc >/dev/null 2>&1; then echo "FAIL: a wrong passphrase restored the backup"; exit 1; else echo "wrong passphrase: restore refused (good)"; fi
  runuser -u postgres -- env TARGET_DB_URL="$(URL scratch)" BACKUP_PASSPHRASE="$BACKUP_PASSPHRASE" PATH="$PGBIN:$PATH" bash scripts/backup/restore-drill.sh $DIR/out/*.dump.enc "$(URL source)"
  echo "plain-text check: $(strings $DIR/out/*.dump.enc | grep -c 'Student ' ) readable student names in the encrypted file"
} 2>&1 | tee docs/audit-evidence/restore-drill.txt
