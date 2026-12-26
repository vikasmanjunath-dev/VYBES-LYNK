#!/usr/bin/env bash
# Appends today's pilot key results to a CSV. Read-only, counts only (no names). Run it each Monday.
#
#   export DATABASE_URL='...'            # Dashboard > Connect > Session pooler; never written or printed
#   bash scripts/ops/kr-snapshot.sh [file]   # default: docs/reports/kr-weekly.csv
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT="${1:-docs/reports/kr-weekly.csv}"
: "${DATABASE_URL:?set DATABASE_URL}"
command -v psql >/dev/null || { echo "psql is required (PostgreSQL client)"; exit 2; }
# Measure up to now, not to the end of the pilot window (set KR_UNTIL=2027-03-08 for the final reading).
ROWS=$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -X -At -F, -c "set default_transaction_read_only = on" \
  -c "set vl.kr_until = '${KR_UNTIL:-now}'" -f scripts/ops/kr-queries.sql)
[ -n "$ROWS" ] || { echo "no rows returned"; exit 1; }
[ -f "$OUT" ] || echo "date,kr,value" > "$OUT"
DAY=$(date +%F)
while IFS= read -r row; do echo "$DAY,$row"; done <<< "$ROWS" >> "$OUT"
echo "added $(echo "$ROWS" | wc -l | tr -d ' ') rows to $OUT"
