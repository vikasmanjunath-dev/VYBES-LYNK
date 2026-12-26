#!/usr/bin/env bash
# Connect to a hosted Supabase project, apply every migration in order, then audit the result.
# Each file runs in one transaction: a failing file leaves nothing behind. Re-running files that already went in can fail,
# so after a stop, fix the cause and continue with --from=<the file that stopped>.
#
#   export DATABASE_URL='postgresql://postgres.<ref>:<password>@<pooler-host>:5432/postgres'   # Dashboard > Connect > Session pooler
#   bash scripts/ops/connect.sh            # empty project only: checks, applies every file, audits
#   bash scripts/ops/connect.sh --check    # checks and audits only, changes nothing
#   bash scripts/ops/connect.sh --from=20261130000000   # apply that file and the later ones only
#
# Or give the pieces and the script builds the direct URL (needs IPv6 on your network):
#   SUPABASE_REF=<ref> SUPABASE_DB_PASSWORD=<password> bash scripts/ops/connect.sh
#
# The password is read from the environment only; it is never written to a file or printed.
set -euo pipefail
cd "$(dirname "$0")/../.."
MODE=apply; FROM=""
for a in "$@"; do
  case "$a" in
    --check) MODE=check;;
    --from=[0-9]*) FROM="${a#--from=}";;
    *) echo "unknown option: $a (use --check or --from=YYYYMMDDhhmmss)"; exit 2;;
  esac
done
command -v psql >/dev/null || { echo "psql is required (PostgreSQL client)"; exit 2; }

if [ -z "${DATABASE_URL:-}" ]; then
  : "${SUPABASE_REF:?set DATABASE_URL, or SUPABASE_REF and SUPABASE_DB_PASSWORD}"; : "${SUPABASE_DB_PASSWORD:?set SUPABASE_DB_PASSWORD}"
  PW=$(node -e 'process.stdout.write(encodeURIComponent(process.env.SUPABASE_DB_PASSWORD))')
  DATABASE_URL="postgresql://postgres:${PW}@db.${SUPABASE_REF}.supabase.co:5432/postgres?sslmode=require"
fi
P=(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -X)
one() { "${P[@]}" -At -c "$1"; }

echo "== 1/4 connection"
one "select 'connected to ' || current_database() || ' as ' || current_user || ', Postgres ' || current_setting('server_version')" \
  || { echo "cannot connect. If the host does not resolve, your network has no IPv6: use the Session pooler string from Dashboard > Connect."; exit 3; }

echo "== 2/4 what is already there"
HAS_APP=$(one "select (to_regclass('public.profiles') is not null)::int")
USERS=$(one "select count(*) from auth.users")
echo "   app schema present: $([ "$HAS_APP" = 1 ] && echo yes || echo no); auth users: $USERS"
if [ "$USERS" -gt 0 ] && [ "$HAS_APP" = 0 ]; then echo "   this project has accounts but no app schema: refusing to continue (wrong project?)"; exit 4; fi
for e in pgcrypto pg_cron; do
  one "select '   extension $e: ' || coalesce((select 'installed' from pg_extension where extname='$e'), 'NOT installed (Dashboard > Database > Extensions)')"
done

if [ "$MODE" = apply ] && [ "$HAS_APP" = 1 ] && [ -z "$FROM" ]; then
  echo "This database already has the app. Replaying old files can overwrite settings (20261121 resets the allowed-emails list)."
  echo "Nothing was changed. Name the first file it does not have yet, for example: bash scripts/ops/connect.sh --from=20261124000000"
  exit 6
fi

if [ "$MODE" = apply ]; then
  echo "== 3/4 applying migrations"
  for f in supabase/migrations/*.sql; do
    case "$f" in *_init.sql) if [ "$HAS_APP" = 1 ]; then echo "   skip (already applied) $f"; continue; fi;; esac
    n=$(basename "$f"); if [ -n "$FROM" ] && [[ "$n" < "$FROM" ]]; then continue; fi
    echo "   $f"
    PGOPTIONS="-c client_min_messages=warning" "${P[@]}" --single-transaction -o /dev/null -f "$f" \
      || { echo "STOPPED at $f (nothing from this file was kept). After fixing the cause: bash scripts/ops/connect.sh --from=${n%%_*}"; exit 5; }
  done
else
  echo "== 3/4 applying migrations: skipped (--check)"
fi

echo "== 4/4 audit"
audit_status=0; audit=$("${P[@]}" -f supabase/verify/remote_audit.sql 2>&1) || audit_status=$?
printf '%s\n' "$audit" | grep -E "NOTICE|WARNING|ERROR" | sed -E 's/^(psql:[^ ]+ )?//' || true
if [ "$audit_status" -ne 0 ]; then echo "AUDIT FAILED: do not deploy. Fix the FAIL lines above, then run this again with --check."; exit 7; fi
echo "done. Next: npm run config:sql / campus:sql / roster:sql, then deploy (bash scripts/ops/deploy.sh) and run docs/testing/REAL_BACKEND_T01.md."
