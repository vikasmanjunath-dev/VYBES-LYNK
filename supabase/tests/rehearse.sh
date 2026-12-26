#!/usr/bin/env bash
# Rehearses the live upgrade on a throw-away local PostgreSQL: old schema (up to LIVE) + data -> every newer migration,
# one transaction each -> remote audit -> all rollbacks in reverse -> apply again. Row counts must never change.
# Usage: PGBIN=/path/to/pg16/bin bash supabase/tests/rehearse.sh      (LIVE=20261123000000 by default)
set -euo pipefail
cd "$(dirname "$0")/../.."
LIVE=${LIVE:-20261123000000}
B=${PGBIN:+$PGBIN/}; D=$(mktemp -d); PORT=54337
"${B}initdb" -E UTF8 --locale=C -D "$D/data" -A trust -U postgres >/dev/null
"${B}pg_ctl" -D "$D/data" -o "-p $PORT -k $D -c listen_addresses=''" -l "$D/log" -w start >/dev/null
trap '"${B}pg_ctl" -D "$D/data" -m fast stop >/dev/null; rm -rf "$D"' EXIT
q() { "${B}psql" -h "$D" -p $PORT -U postgres -d postgres -qAt -v ON_ERROR_STOP=1 "$@"; }
run() { q "$@" >/dev/null 2>"$D/err" || { echo "FAILED: $*"; grep -E 'ERROR|DETAIL' "$D/err"; exit 1; }; }
run -f supabase/tests/shim.sql
new=()
for f in supabase/migrations/*.sql; do v=$(basename "$f"); if [[ "${v:0:14}" > "$LIVE" ]]; then new+=("$f"); else run -f "$f"; fi; done
if [[ ${#new[@]} -eq 0 ]]; then echo "nothing newer than $LIVE to rehearse"; exit 0; fi
run <<'SQL'
update private.config set value = '"self_declared"' where key = 'usn_verification';
insert into auth.users (id, email, raw_user_meta_data) select ('00000000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid, 'r' || g || '@college.edu',
  jsonb_build_object('usn', '1MS22RH' || lpad(g::text, 3, '0'), 'full_name', 'Rehearsal User', 'branch', 'CSE', 'course', 'B.E.', 'year', 1 + g % 4, 'age', 20, 'accepted_terms', true)
  from generate_series(1, 200) g;
insert into public.connections (requester_id, receiver_id, status) select ('00000000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid,
  ('00000000-0000-0000-0000-' || lpad((g + 1)::text, 12, '0'))::uuid, 'accepted' from generate_series(1, 199, 2) g;
insert into public.messages (connection_id, sender_id, body) select id, requester_id, 'hello' from public.connections;
insert into public.reports (reporter_id, reported_id, reason, category) select requester_id, receiver_id, 'rehearsal', 'other' from public.connections limit 10;
SQL
rows() { q -c "select (select count(*) from public.profiles) || '/' || (select count(*) from public.connections) || '/' || (select count(*) from public.messages) || '/' || (select count(*) from public.reports)"; }
want=$(rows)
[[ "$want" == "200/100/100/10" ]] || { echo "seed is wrong: $want"; exit 1; }
check() { local got; got=$(rows); [[ "$got" == "$want" ]] || { echo "rows changed after $1: $want -> $got"; exit 1; }; echo "ok: $1 (rows $got)"; }
for f in "${new[@]}"; do run -1 -f "$f"; done
check "upgrade of ${#new[@]} migrations"
run -f supabase/verify/remote_audit.sql
grep -E 'WARN|FAIL' "$D/err" | sed 's/^.*NOTICE:  /  audit /' || true
for ((i = ${#new[@]} - 1; i >= 0; i--)); do r="supabase/rollbacks/$(basename "${new[$i]}" .sql).down.sql"; run -1 -f "$r"; done
check "rollback"
for f in "${new[@]}"; do run -1 -f "$f"; done
check "re-apply"
echo "REHEARSAL PASSED"
