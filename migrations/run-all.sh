#!/usr/bin/env bash
# Applies every migrations/*.sql file not yet recorded in schema_migrations,
# in file-name order. Safe to rerun. Reads DB settings from server/.env.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT/server/.env}"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE (copy server/.env.example and fill it in)." >&2
  exit 1
fi

env_value() { grep -E "^$1=" "$ENV_FILE" | tail -n1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
DB_HOST="$(env_value DB_HOST)"; DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="$(env_value DB_PORT)"; DB_PORT="${DB_PORT:-3306}"
DB_NAME="$(env_value DB_NAME)"
DB_USER="$(env_value DB_USER)"
DB_PASSWORD="$(env_value DB_PASSWORD)"

CLIENT="$(command -v mariadb || command -v mysql || true)"
if [[ -z "$CLIENT" ]]; then
  echo "Neither the mariadb nor the mysql client is installed." >&2
  exit 1
fi

sql() { MYSQL_PWD="$DB_PASSWORD" "$CLIENT" -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" "$DB_NAME" "$@"; }

sql -e "CREATE TABLE IF NOT EXISTS schema_migrations (
  name VARCHAR(190) NOT NULL PRIMARY KEY,
  applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"

applied=0
for file in "$ROOT"/migrations/*.sql; do
  name="$(basename "$file")"
  done_already="$(sql -N -e "SELECT COUNT(*) FROM schema_migrations WHERE name = '$name'")"
  if [[ "$done_already" == "0" ]]; then
    echo "Applying $name"
    sql < "$file"
    sql -e "INSERT INTO schema_migrations (name) VALUES ('$name')"
    applied=$((applied + 1))
  fi
done
echo "Migrations up to date ($applied applied)."
