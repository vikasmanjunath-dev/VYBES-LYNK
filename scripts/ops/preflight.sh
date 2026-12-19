#!/usr/bin/env bash
# Checks this Mac is ready for the M1 steps (dump, apply, deploy) BEFORE the day. Read-only: it never connects to the database,
# never deploys, and never prints a value from deploy.env (only key names).   bash scripts/ops/preflight.sh
#   PG_MAJOR=17            the hosted PostgreSQL major version (default 17, as of 2026-11)
#   PREFLIGHT_ENV=path     deploy.env to check (default deploy.env)
#   PREFLIGHT_SKIP_BUILD=1 skip the 30 s production build check
set -uo pipefail
cd "$(dirname "$0")/../.."
FAIL=0
ERR=$(mktemp); trap 'rm -f "$ERR"' EXIT
ok()   { echo "PASS  $1"; }
bad()  { echo "FAIL  $1"; FAIL=1; }
warn() { echo "WARN  $1"; }

command -v node >/dev/null && ok "node $(node -v)" || bad "node is missing"
command -v npx >/dev/null && ok "npx present" || bad "npx is missing (install Node from nodejs.org)"
command -v psql >/dev/null && ok "psql present" || bad "psql is missing: brew install postgresql@${PG_MAJOR:-17}"

want=${PG_MAJOR:-17}
. scripts/backup/pgclient.sh
if find_client pg_dump "$want" >/dev/null 2>"$ERR"; then ok "pg_dump $want or newer: $(find_client pg_dump "$want")"; else bad "$(cat "$ERR")"; fi
find_client pg_restore "$want" >/dev/null 2>&1 && ok "pg_restore $want or newer" || bad "pg_restore $want or newer is missing: brew install postgresql@$want"
command -v sha256sum >/dev/null && ok "sha256sum present" || bad "sha256sum is missing"
if echo x | openssl enc -aes-256-cbc -pbkdf2 -iter 1000 -salt -pass pass:t 2>/dev/null | openssl enc -d -aes-256-cbc -pbkdf2 -iter 1000 -pass pass:t >/dev/null 2>&1; then ok "openssl supports the dump encryption"; else bad "openssl cannot do AES-256 with PBKDF2: brew install openssl"; fi

ENVF=${PREFLIGHT_ENV:-deploy.env}
if [ -f "$ENVF" ]; then
  ok "$ENVF exists"
  need=(VITE_SUPABASE_URL VITE_SUPABASE_ANON_KEY VITE_ALLOWED_EMAIL_DOMAINS VITE_CAMPUS_NAME VITE_CAMPUS_LAT VITE_CAMPUS_LNG VITE_CAMPUS_RADIUS_M VITE_TILE_URL VITE_OPERATOR_NAME VITE_CONTACT_EMAIL)
  lines=(); while IFS= read -r l || [[ -n "$l" ]]; do
    [[ "$l" =~ ^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*)=[[:space:]]*(.*[^[:space:]])?[[:space:]]*$ ]] && lines+=("${BASH_REMATCH[1]}=${BASH_REMATCH[2]}")
  done < "$ENVF"
  missing=(); for k in "${need[@]}"; do
    found=0; for kv in ${lines[@]+"${lines[@]}"}; do [[ "$kv" == "$k="?* ]] && found=1; done
    [ $found = 1 ] || missing+=("$k")
  done
  [ ${#missing[@]} = 0 ] && ok "deploy.env has every key the deploy needs" || bad "deploy.env is missing a value for: ${missing[*]}"
  for kv in ${lines[@]+"${lines[@]}"}; do [[ "$kv" == VITE_*SERVICE*=* || "$kv" == *service_role* ]] && bad "deploy.env holds something that looks like a service-role key: remove it"; done
  if [ "${PREFLIGHT_SKIP_BUILD:-}" = 1 ]; then warn "production build check skipped"; else
    OUT=$(mktemp -d); if (for kv in ${lines[@]+"${lines[@]}"}; do export "$kv"; done; npx vite build --outDir "$OUT" --emptyOutDir >"$OUT.log" 2>&1); then ok "production build accepts deploy.env"; else bad "production build refused deploy.env: $(grep -E 'is not set|must be|placeholder|error' "$OUT.log" | head -3 | tr '\n' ' ')"; fi
    rm -rf "$OUT" "$OUT.log"
  fi
else bad "$ENVF is missing: copy .env.example to deploy.env and fill it in"; fi

[ -f .vercel/project.json ] && ok "Vercel project is linked" || bad "not linked to Vercel: npx vercel login, then npx vercel link"
[ -n "${DATABASE_URL:-}${SUPABASE_DB_PASSWORD:-}" ] && ok "a database connection is set in this shell (not tested here)" || warn "DATABASE_URL not set in this shell: needed only for connect.sh and backup.sh, never stored"

echo
[ $FAIL = 0 ] && echo "READY for the local part of M1. Still yours: rotate the password, take the dump, then say \"apply it\"." || echo "NOT READY: fix the FAIL lines above."
exit $FAIL
