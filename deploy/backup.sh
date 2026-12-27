#!/usr/bin/env bash
# Writes an encrypted copy of the database at DATABASE_URL to the file named, but only if restoring
# that copy brings back every table with its rows. Needs Docker and age.
#
#   DATABASE_URL=... BACKUP_PUBLIC_KEY=age1... bash deploy/backup.sh out.dump.age
#
# Only the owner's private key opens the file; nothing here has it.
set -euo pipefail
target=${1:?Name the file to write}
: "${DATABASE_URL:?}" "${BACKUP_PUBLIC_KEY:?}"
# As new as the database's own version or newer: an older pg_dump refuses.
image=postgres:18
umask 077
work=$(mktemp -d)
restore=tensordojo-restore-$$
trap 'docker rm -f "$restore" >/dev/null 2>&1 || true; rm -rf "$work"' EXIT

# The rows are counted before the copy is made and again in the copy. People use the site meanwhile,
# so the counts may differ a little. What this must catch is a table that is missing or lost its rows.
count_rows='select table_schema || $$.$$ || table_name || $$ $$ ||
  (xpath($$/row/n/text()$$, query_to_xml(format($$select count(*) as n from %I.%I$$,
    table_schema, table_name), false, true, $$$$)))[1]::text
  from information_schema.tables
  where table_type = $$BASE TABLE$$ and table_schema in ($$public$$, $$drizzle$$) order by 1'
# Through the environment, so the password is not in a list of running programs. The host's
# network, so a database on this machine can be copied too.
docker run --rm --network host -e DATABASE_URL -e SQL="$count_rows" "$image" \
  sh -c 'psql "$DATABASE_URL" -AtqX -v ON_ERROR_STOP=1 -c "$SQL"' >"$work/live"

docker run --rm --network host -e DATABASE_URL "$image" \
  sh -c 'pg_dump "$DATABASE_URL" --format=custom --no-owner --no-privileges' >"$work/dump"

docker run -d --name "$restore" -e POSTGRES_HOST_AUTH_METHOD=trust "$image" >/dev/null
# Over TCP: during its first start the server answers on its socket only, then restarts.
for _ in $(seq 60); do
  docker exec "$restore" pg_isready -qh 127.0.0.1 -U postgres && break
  sleep 1
done
# Its messages can quote rows, and anybody can read the logs of a public repository.
if ! docker exec -i "$restore" pg_restore -h 127.0.0.1 -U postgres -d postgres --no-owner \
  --exit-on-error <"$work/dump" 2>/dev/null; then
  echo "The copy could not be restored. Run this script on your own computer to see why." >&2
  exit 1
fi

docker exec -e SQL="$count_rows" "$restore" \
  sh -c 'psql -h 127.0.0.1 -U postgres -AtqX -v ON_ERROR_STOP=1 -c "$SQL"' >"$work/copy"
awk '
  NR == FNR { copy[$1] = $2; next }
  { tables++ }
  !($1 in copy) { print "missing from the copy: " $1; bad = 1; next }
  { rows += copy[$1] }
  copy[$1] == 0 && $2 > 0 || copy[$1] < $2 * 0.99 - 20 || copy[$1] > $2 * 1.01 + 20 {
    print $1 ": " copy[$1] " rows in the copy, " $2 " in the database"; bad = 1
  }
  END {
    if (!tables) { print "the database has no tables"; bad = 1 }
    if (!bad) print "restored " tables " tables with " rows " rows"
    exit bad
  }
' "$work/copy" "$work/live" >&2

age --recipient "$BACKUP_PUBLIC_KEY" --output "$target" "$work/dump"
