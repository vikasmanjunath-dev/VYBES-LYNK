# Sourced by backup.sh and restore-drill.sh: PostgreSQL client tools cannot work with a server newer than themselves.
server_major() { local n; n=$(psql "$1" -XAtc 'show server_version_num') || return 1; echo $((n / 10000)); }

# find_client <tool> <major>: the first copy of the tool that is at least that version.
find_client() {
  local c list=()
  [ -n "${PGBIN:-}" ] && list+=("$PGBIN/$1")
  if [ -z "${PGBIN_ONLY:-}" ]; then   # PGBIN_ONLY is for tests: never look at the machine's own PostgreSQL
    list+=("$(command -v "$1" || true)" /opt/homebrew/opt/postgresql@*/bin/"$1" /opt/homebrew/opt/libpq/bin/"$1" /usr/lib/postgresql/*/bin/"$1")
  fi
  for c in "${list[@]}"; do
    [ -x "$c" ] && [ "$("$c" --version | awk '{print int($3)}')" -ge "$2" ] && { echo "$c"; return 0; }
  done
  echo "The database is PostgreSQL $2, but no $1 $2 or newer was found. On a Mac: brew install postgresql@$2" >&2
  return 1
}
