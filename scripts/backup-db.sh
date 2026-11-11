#!/usr/bin/env bash
# Dumps the database to backups/colearn_code_<timestamp>.sql.gz. Reads server/.env.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/server/.env"
env_value() { grep -E "^$1=" "$ENV_FILE" | tail -n1 | cut -d= -f2-; }
DB_HOST="$(env_value DB_HOST)"; DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="$(env_value DB_PORT)"; DB_PORT="${DB_PORT:-3306}"
DB_NAME="$(env_value DB_NAME)"; DB_USER="$(env_value DB_USER)"; DB_PASSWORD="$(env_value DB_PASSWORD)"

DUMP="$(command -v mariadb-dump || command -v mysqldump)"
mkdir -p "$ROOT/backups"
out="$ROOT/backups/${DB_NAME}_$(date +%Y%m%d_%H%M%S).sql.gz"
MYSQL_PWD="$DB_PASSWORD" "$DUMP" -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" \
  --single-transaction --routines "$DB_NAME" | gzip > "$out"
echo "Wrote $out"
