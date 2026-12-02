#!/bin/sh
# Start a new PostgreSQL cluster so the fixtures never touch a real project.
set -eu
work=$(mktemp -d)
trap 'pg_ctl -D "$work/db" -m fast stop >/dev/null 2>&1 || true; rm -rf "$work"' EXIT
initdb -D "$work/db" -A trust -U postgres > "$work/init.log"
pg_ctl -D "$work/db" -l "$work/log" -o "-k $work -c listen_addresses=''" start
for file in tests/supabase-stubs.sql supabase/migrations/*.sql tests/permissions.sql tests/highlights.sql; do
  psql -X -h "$work" -U postgres -v ON_ERROR_STOP=1 -f "$file" > "$work/tests.log"
done
echo "Database permissions and timeline regression checks passed."
