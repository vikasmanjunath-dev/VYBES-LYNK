#!/usr/bin/env bash
# Encrypted logical backup of the application schemas.
#   SOURCE_DB_URL=postgres://...  BACKUP_PASSPHRASE=...  scripts/backup/backup.sh [outdir]
# Output: <outdir>/vl-YYYYmmddTHHMMSSZ.dump.enc  +  .sha256   (AES-256-CBC, PBKDF2 600k).  The plain dump never touches disk.
# Contains personal data and the USN pepper: store it in a private bucket, access limited to two named people, expire after the
# retention period in the Privacy Policy. Keep BACKUP_PASSPHRASE in a password manager, NOT next to the backups.
set -euo pipefail
: "${SOURCE_DB_URL:?set SOURCE_DB_URL}" "${BACKUP_PASSPHRASE:?set BACKUP_PASSPHRASE}"
. "$(dirname "$0")/pgclient.sh"
PG_DUMP=$(find_client pg_dump "$(server_major "$SOURCE_DB_URL")") || exit 3
OUT=${1:-backups}; mkdir -p "$OUT"
STAMP=$(date -u +%Y%m%dT%H%M%SZ); FILE="$OUT/vl-$STAMP.dump.enc"
trap '[ -f "$FILE.sha256" ] || rm -f "$FILE"' EXIT   # a failed dump must not leave a file that looks like a backup
# public + private = all application data; auth is included so sign-ins survive; storage objects (photos) are NOT in the database dump.
"$PG_DUMP" "$SOURCE_DB_URL" -Fc --no-owner --no-privileges -n public -n private -n auth \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass env:BACKUP_PASSPHRASE -out "$FILE"
sha256sum "$FILE" > "$FILE.sha256"
echo "$FILE ($(du -h "$FILE" | cut -f1))"
