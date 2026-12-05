#!/usr/bin/env bash
# One-command production deploy without git:  bash scripts/ops/deploy.sh   (run from the project folder, after `npx vercel login` + `npx vercel link`)
set -euo pipefail
cd "$(dirname "$0")/../.."
# Only KEY=value lines count; comments, blanks, stray characters are ignored. Spaces around the value are trimmed.
lines=(); while IFS= read -r l || [[ -n "$l" ]]; do
  [[ "$l" =~ ^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*)=[[:space:]]*(.*[^[:space:]])?[[:space:]]*$ ]] && lines+=("${BASH_REMATCH[1]}=${BASH_REMATCH[2]}")
done < deploy.env
for kv in "${lines[@]}"; do export "$kv"; done
echo "== 1/4 CSP headers for these values"; npm run -s csp:apply
echo "== 2/4 build check (fails with a clear message while any value above is missing)"; npm run -s build
echo "== 3/4 deploy to Vercel production"
args=(); for kv in "${lines[@]}"; do args+=(--build-env "$kv"); done
npx vercel --prod --yes "${args[@]}"
echo "== 4/4 done: now send the URL"
