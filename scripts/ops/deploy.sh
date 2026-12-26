#!/usr/bin/env bash
# One-command production deploy without git:  bash scripts/ops/deploy.sh   (run from the project folder, after `npx vercel login` + `npx vercel link`)
set -euo pipefail
cd "$(dirname "$0")/../.."
# Only KEY=value lines count; comments, blanks, stray characters are ignored. Spaces around the value are trimmed.
lines=(); while IFS= read -r l || [[ -n "$l" ]]; do
  l=${l%$'\r'}   # a file saved on Windows
  [[ "$l" =~ ^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*)=[[:space:]]*(.*[^[:space:]])?[[:space:]]*$ ]] || continue
  k=${BASH_REMATCH[1]}; v=${BASH_REMATCH[2]}
  [[ "$v" =~ ^\"(.*)\"$ || "$v" =~ ^\'(.*)\'$ ]] && v=${BASH_REMATCH[1]}   # quotes are not part of the value (as in config:sql)
  lines+=("$k=$v")
done < deploy.env
for kv in ${lines[@]+"${lines[@]}"}; do export "$kv"; done
echo "== 1/4 CSP headers for these values"; npm run -s csp:apply
echo "== 2/4 build check (fails with a clear message while any value above is missing)"; npm run -s build
node "$(dirname "$0")/schema-check.mjs" || true
echo "== 3/4 deploy to Vercel production"
args=(); for kv in ${lines[@]+"${lines[@]}"}; do args+=(--build-env "$kv"); done
npx vercel --prod --yes ${args[@]+"${args[@]}"}
echo "== 4/4 done: now send the URL"
