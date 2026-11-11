#!/usr/bin/env bash
# Local development setup (macOS or Linux). Rerunnable.
#   1. creates server/.env from the example (if missing) with a random session secret
#   2. creates the database and database user (asks for the MariaDB root login)
#   3. installs dependencies, runs migrations, and creates an admin account
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/server/.env"
cd "$ROOT"

command -v node >/dev/null || { echo "Node.js 20+ is required." >&2; exit 1; }
CLIENT="$(command -v mariadb || command -v mysql || true)"
[[ -n "$CLIENT" ]] || { echo "Install MariaDB first (macOS: brew install mariadb && brew services start mariadb)." >&2; exit 1; }

if [[ ! -f "$ENV_FILE" ]]; then
  cp server/.env.example "$ENV_FILE"
  secret="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
  dbpass="$(node -e "console.log(require('crypto').randomBytes(12).toString('hex'))")"
  sed -i.bak -e "s/^SESSION_SECRET=.*/SESSION_SECRET=$secret/" -e "s/^DB_PASSWORD=.*/DB_PASSWORD=$dbpass/" "$ENV_FILE"
  rm -f "$ENV_FILE.bak"
  echo "Created server/.env"
fi

env_value() { grep -E "^$1=" "$ENV_FILE" | tail -n1 | cut -d= -f2-; }
DB_NAME="$(env_value DB_NAME)"
DB_USER="$(env_value DB_USER)"
DB_PASSWORD="$(env_value DB_PASSWORD)"

echo "Creating database '$DB_NAME' and user '$DB_USER' (MariaDB root access needed)."
read -r -p "MariaDB admin user [root]: " ROOT_USER
ROOT_USER="${ROOT_USER:-root}"
"$CLIENT" -u "$ROOT_USER" -p <<SQL
CREATE DATABASE IF NOT EXISTS \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
CREATE USER IF NOT EXISTS '$DB_USER'@'127.0.0.1' IDENTIFIED BY '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'localhost';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'127.0.0.1';
FLUSH PRIVILEGES;
SQL

npm install
npm run install:all
bash migrations/run-all.sh
node server/scripts/create-admin.js

echo
echo "Done. Start the app with:  npm run dev"
echo "Then open http://localhost:5173 (the API runs on the PORT in server/.env, default 4100)."
