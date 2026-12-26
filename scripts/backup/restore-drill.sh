#!/usr/bin/env bash
# Restores an encrypted backup into a SCRATCH database and proves it is usable.   Never point TARGET_DB_URL at production.
#   TARGET_DB_URL=postgres://.../scratch  BACKUP_PASSPHRASE=...  scripts/backup/restore-drill.sh backups/vl-....dump.enc [SOURCE_DB_URL]
# With SOURCE_DB_URL it also compares row counts and a checksum of profile ids between source and restored copy.
set -euo pipefail
: "${TARGET_DB_URL:?set TARGET_DB_URL (a scratch database)}" "${BACKUP_PASSPHRASE:?set BACKUP_PASSPHRASE}"
FILE=${1:?backup file}; SRC=${2:-}
. "$(dirname "$0")/pgclient.sh"
PG_RESTORE=$(find_client pg_restore "$(server_major "$TARGET_DB_URL")") || exit 3
# an `&&` chain would not stop the script on a bad checksum
if [ -f "$FILE.sha256" ]; then
  (cd "$(dirname "$FILE")" && sha256sum -c "$(basename "$FILE").sha256" >/dev/null) || { echo "CHECKSUM MISMATCH: not restoring $FILE"; exit 1; }
  echo "checksum ok"
fi
T0=$(date +%s)
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_PASSPHRASE -in "$FILE" | "$PG_RESTORE" -d "$TARGET_DB_URL" --no-owner --no-privileges --clean --if-exists --exit-on-error
T1=$(date +%s)
q() { psql "$1" -Atc "$2"; }
Q="select (select count(*) from public.profiles)||'/'||(select count(*) from public.presence)||'/'||(select count(*) from public.connections)||'/'||(select count(*) from public.messages)||'/'||(select count(*) from public.reports)||'/'||(select count(*) from private.config)||'/'||(select count(*) from auth.users)||'/'||(select count(*) from pg_policies where schemaname='public')||'/'||(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private'))||'/'||coalesce((select md5(string_agg(id::text, ',' order by id)) from public.profiles),'')"
GOT=$(q "$TARGET_DB_URL" "$Q")
echo "restored  (profiles/presence/connections/messages/reports/config/auth.users/policies/functions/checksum): $GOT"
echo "restore took $((T1-T0)) s"
if [ -n "$SRC" ]; then
  WANT=$(q "$SRC" "$Q")
  echo "source    (same fields): $WANT"
  [ "$GOT" = "$WANT" ] && echo "MATCH: restored copy equals the source" || { echo "MISMATCH"; exit 1; }
fi
