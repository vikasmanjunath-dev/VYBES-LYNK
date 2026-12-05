#!/usr/bin/env bash
# T-01: apply the migrations to a STAGING Supabase project and run the end-to-end flow against the real backend (VITE_DEMO_MODE=false).
# This script cannot run without your staging project. It refuses to run unless you confirm the target is staging.
#
# Required environment:
#   STAGING_DB_URL              postgres connection string of the STAGING project (Dashboard > Settings > Database)
#   VITE_SUPABASE_URL           https://<staging-ref>.supabase.co
#   VITE_SUPABASE_ANON_KEY      staging anon key
#   SUPABASE_SERVICE_ROLE_KEY   staging service-role key (used only by the test to create/confirm throw-away users)
#   STAGING_CONFIRM=yes-this-is-staging
set -euo pipefail
cd "$(dirname "$0")/../.."
for v in STAGING_DB_URL VITE_SUPABASE_URL VITE_SUPABASE_ANON_KEY SUPABASE_SERVICE_ROLE_KEY; do
  [ -n "${!v:-}" ] || { echo "missing $v (see header of scripts/staging/run.sh)"; exit 2; }
done
[ "${STAGING_CONFIRM:-}" = "yes-this-is-staging" ] || { echo "set STAGING_CONFIRM=yes-this-is-staging to confirm the target is NOT production"; exit 2; }
case "$VITE_SUPABASE_URL" in https://*.supabase.co*) ;; *) echo "VITE_SUPABASE_URL must be an https://<ref>.supabase.co URL"; exit 2;; esac
command -v psql >/dev/null || { echo "psql is required"; exit 2; }

echo "== 1/4 applying migrations (idempotent, in order)"
for f in supabase/migrations/*.sql; do
  echo "   $f"; psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -q -f "$f" >/dev/null
done

echo "== 2/4 server configuration for staging (campus box, domains, avatar prefix) from the environment"
node scripts/config-sql.mjs | psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -q >/dev/null
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -q -c "update private.config set value = '\"roster\"' where key = 'usn_verification'" >/dev/null

echo "== 3/4 building the app in REAL mode"
VITE_DEMO_MODE=false npx vite build --outDir dist-staging

echo "== 4/4 end-to-end flow against the real backend"
STAGING_DB_URL="$STAGING_DB_URL" npx playwright test -c playwright.staging.config.ts
echo "STAGING RUN PASSED"
