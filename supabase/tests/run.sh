#!/usr/bin/env bash
# Checks SkillForge's database rules on a throwaway local Postgres. Needs Docker. Never touches Supabase.
#   bash supabase/tests/run.sh
# 1. Builds a copy of the live database from the baseline migration and adds a sample company.
# 2. Runs ten attacks against the rules as they were on 2026-12-28.
# 3. Shows the points migration stopping on an old double award, cleans it up, then applies all migrations.
# 4. Runs the same attacks again, then checks that normal use still works.
set -euo pipefail
cd "$(dirname "$0")/../.."

NAME=skillforge-rules-test
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --rm --name "$NAME" -e POSTGRES_PASSWORD=test postgres:17-alpine >/dev/null
GUARD_LOG=$(mktemp)
trap 'docker rm -f "$NAME" >/dev/null 2>&1 || true; rm -f "$GUARD_LOG"' EXIT
until docker exec "$NAME" pg_isready -U postgres >/dev/null 2>&1; do sleep 1; done
sleep 2

run() { docker exec -i "$NAME" psql -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
show() { docker exec -i "$NAME" psql -U postgres "$@" 2>&1 | sed 's/^ERROR:  /    BLOCKED: /' | grep -vE '^$|current transaction is aborted|^LINE|^ +\^|^HINT'; }

run < supabase/tests/supabase-shell.sql
run < supabase/migrations/20261228100000_baseline_schema.sql 2>/dev/null
run < supabase/tests/seed.sql

echo "== BEFORE: the rules as exported from the live project on 2026-12-28"
show < supabase/tests/attacks.sql

echo
echo "== Points migration with an old double award present (should stop and change nothing)"
if run < supabase/migrations/20261228110000_award_points_once.sql 2>"$GUARD_LOG"; then
  echo "    UNEXPECTED: the migration did not stop"; exit 1
fi
grep -o 'Found [0-9]* achievement(s) awarded more than once' "$GUARD_LOG" | sed 's/^/    stopped: /'
run < supabase/maintenance/remove-duplicate-points.sql >/dev/null
echo "    duplicates removed with supabase/maintenance/remove-duplicate-points.sql"

for f in 20261228110000_award_points_once 20261228120000_block_direct_browser_writes 20261228130000_hide_api_keys_and_tidy_rules; do
  run < "supabase/migrations/$f.sql" >/dev/null
  echo "    applied $f"
done

echo
echo "== AFTER: all migrations applied"
show < supabase/tests/attacks.sql

echo
echo "== Normal use after the migrations"
show < supabase/tests/normal-use.sql
