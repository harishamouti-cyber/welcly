#!/usr/bin/env bash
# Proves the latest nightly backup really restores: downloads it, decrypts it, loads it into a
# throwaway local Postgres database, prints row counts, then deletes everything it made.
#
# Needs: gh (signed in), local Postgres with pgvector (brew install postgresql@18 pgvector),
# and BACKUP_PASSPHRASE in the environment:
#   BACKUP_PASSPHRASE='…' scripts/restore-check.sh
set -euo pipefail
: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE (from your password manager)}"

DB=welcly_restore_check
WORK=$(mktemp -d)
ROLES_MADE=()
cleanup() {
  dropdb --if-exists "$DB" >/dev/null 2>&1 || true
  for r in "${ROLES_MADE[@]:-}"; do [ -n "$r" ] && psql -q -d postgres -c "drop role if exists $r" || true; done
  rm -rf "$WORK"
}
trap cleanup EXIT

RUN=$(gh run list --workflow=backup.yml -L 10 --json databaseId,conclusion \
  --jq '[.[] | select(.conclusion=="success")][0].databaseId')
[ -n "$RUN" ] || { echo "No successful backup run found."; exit 1; }
echo "Backup from run $RUN"
gh run download "$RUN" -D "$WORK" >/dev/null
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "$(find "$WORK" -name '*.enc')" \
  -pass env:BACKUP_PASSPHRASE | gunzip > "$WORK/welcly.sql"

# Stand-ins for what every Supabase database already has: its roles, auth.uid() and the
# sign-in tables (the backup holds their rows, not their definitions).
for r in anon authenticated service_role; do
  if [ "$(psql -tA -d postgres -c "select 1 from pg_roles where rolname='$r'")" != "1" ]; then
    psql -q -d postgres -c "create role $r nologin"
    ROLES_MADE+=("$r")
  fi
done
python3 -I - "$WORK/welcly.sql" > "$WORK/auth.sql" <<'EOF'
import re, sys
sql = open(sys.argv[1]).read()
print("create schema if not exists auth;")
print("create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;")
for m in re.finditer(r'^COPY auth\.(\w+) \(([^)]*)\) FROM stdin;', sql, re.M):
    cols = [c.strip() for c in m.group(2).split(",")]
    defs = ", ".join(f"{c} uuid primary key" if (m.group(1) == "users" and c == "id") else f"{c} text" for c in cols)
    print(f"create table auth.{m.group(1)} ({defs});")
EOF

dropdb --if-exists "$DB" >/dev/null 2>&1
createdb "$DB"
psql -q -d "$DB" -c "create extension vector" -f "$WORK/auth.sql"
psql -d "$DB" -f "$WORK/welcly.sql" > "$WORK/restore.log" 2>&1 || true
ERRORS=$(grep ERROR "$WORK/restore.log" | grep -vc 'schema "public" already exists' || true)

psql -d "$DB" -tA -c "select string_agg(format('select %L as t, count(*) as n from public.%I', tablename, tablename), ' union all ' order by tablename) from pg_tables where schemaname='public'" > "$WORK/counts.sql"
psql -d "$DB" -F' ' -tA -f "$WORK/counts.sql" | awk '$2 > 0 { printf "  %-22s %s\n", $1, $2 }'
SHOPS=$(psql -d "$DB" -tA -c "select count(*) from public.shops")
if [ "$ERRORS" -eq 0 ] && [ "$SHOPS" -gt 0 ]; then
  echo "Restore OK: $SHOPS shops, no errors."
else
  echo "Restore FAILED: $ERRORS errors, $SHOPS shops."; grep ERROR "$WORK/restore.log" | head -5; exit 1
fi
