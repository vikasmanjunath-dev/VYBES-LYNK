#!/usr/bin/env bash
# Runs a repro script against (a) the init-only schema and (b) the fully migrated schema; writes docs/audit-evidence/<name>-{before,after}.txt
# Usage: scripts/evidence/run.sh g1   (needs the same local PostgreSQL 16 as supabase/tests/run.sh)
set -euo pipefail
cd "$(dirname "$0")/../.."
NAME=${1:?name (e.g. g1)}
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}; DIR=/tmp/vl-evidence; PORT=54331
RUN="runuser -u postgres --"; [ "$(id -u)" = 0 ] || RUN=""
cleanup() { $RUN $PGBIN/pg_ctl -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; }
trap cleanup EXIT; cleanup
rm -rf "$DIR"; mkdir -p "$DIR"; chown postgres "$DIR" 2>/dev/null || true
$RUN $PGBIN/initdb -E UTF8 --locale=C.UTF-8 -D "$DIR/data" -A trust -U postgres >/dev/null
$RUN $PGBIN/pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
mkdir -p docs/audit-evidence
for which in before after; do
  $RUN $PGBIN/createdb -h $DIR -p $PORT -U postgres $which
  P="$RUN $PGBIN/psql -h $DIR -p $PORT -U postgres -d $which -X -q"
  $P -v ON_ERROR_STOP=1 -o /dev/null < supabase/tests/shim.sql 2>/dev/null
  if [ $which = before ]; then $P -v ON_ERROR_STOP=1 -o /dev/null < supabase/migrations/20260101000000_init.sql 2>/dev/null
  else for f in supabase/migrations/*.sql; do $P -v ON_ERROR_STOP=1 -o /dev/null < $f 2>/dev/null; done; fi
  $P -o /dev/null < scripts/evidence/$NAME-repro.sql 2>&1 | sed -n 's/^NOTICE:  //p' | grep ' | ' > docs/audit-evidence/$NAME-$which.txt || true
done
{
  echo "| Check | BEFORE (init schema) | AFTER (with migrations) |"; echo "|---|---|---|"
  paste -d'\n' /dev/null >/dev/null
  python3 - "$NAME" <<'PY'
import sys
n=sys.argv[1]
def load(w):
    d={}
    order=[]
    for l in open(f'docs/audit-evidence/{n}-{w}.txt'):
        k,_,v=l.rstrip('\n').partition(' => ')
        d[k]=v; order.append(k)
    return d,order
b,order=load('before'); a,_=load('after')
for k in order:
    print(f"| {k.replace(' | ', ' — ')} | `{b.get(k,'-')}` | `{a.get(k,'-')}` |")
PY
} > docs/audit-evidence/$NAME-before-after.md
cat docs/audit-evidence/$NAME-before-after.md
