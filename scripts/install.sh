#!/usr/bin/env bash
# Ubuntu 22.04/24.04 server install for coLearn-Code. Rerunnable.
#
#   sudo DOMAIN=csdev.kenyon.edu bash scripts/install.sh
#
# Run from a checkout of the repository (the checkout is the install). It:
#   - installs MariaDB, Node.js 20, PM2, and (optionally) nginx + certbot
#   - writes server/.env if missing (random secrets, PORT=4100)
#   - creates the database and database user
#   - installs dependencies, runs migrations, builds the client
#   - starts the app under PM2 (Express serves the built client and the API)
#   - optionally configures nginx in front of it, with TLS from Let's Encrypt
#
# Settings (environment variables):
#   DOMAIN       host name for nginx/TLS (empty: skip nginx)
#   APP_USER     Linux user that runs the app (default: owner of this checkout)
#   USE_TLS      1 to request a Let's Encrypt certificate (default 0)
#   ADMIN_EMAIL  email for certbot (required when USE_TLS=1)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/server/.env"
DOMAIN="${DOMAIN:-}"
USE_TLS="${USE_TLS:-0}"
APP_USER="${APP_USER:-$(stat -c '%U' "$ROOT")}"

[[ $EUID -eq 0 ]] || { echo "Run with sudo." >&2; exit 1; }
as_app() { sudo -u "$APP_USER" -H bash -lc "cd '$ROOT' && $*"; }

echo "==> System packages"
apt-get update -y
apt-get install -y curl ca-certificates gnupg
# Reuse a database server that is already installed (MariaDB or MySQL);
# install MariaDB only on a machine that has neither.
DB_CLI="$(command -v mariadb || command -v mysql || true)"
if [[ -z "$DB_CLI" ]]; then
  apt-get install -y mariadb-server
  systemctl enable --now mariadb
  DB_CLI="$(command -v mariadb)"
else
  echo "Using the existing database server ($DB_CLI)."
fi
if ! command -v node >/dev/null || [[ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
command -v pm2 >/dev/null || npm install -g pm2

echo "==> server/.env"
if [[ ! -f "$ENV_FILE" ]]; then
  cp "$ROOT/server/.env.example" "$ENV_FILE"
  secret="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
  dbpass="$(node -e "console.log(require('crypto').randomBytes(16).toString('hex'))")"
  sed -i -e "s/^SESSION_SECRET=.*/SESSION_SECRET=$secret/" \
         -e "s/^DB_PASSWORD=.*/DB_PASSWORD=$dbpass/" \
         -e "s/^NODE_ENV=.*/NODE_ENV=production/" "$ENV_FILE"
  if [[ -n "$DOMAIN" ]]; then
    proto=http; [[ "$USE_TLS" == "1" ]] && proto=https
    sed -i -e "s#^CLIENT_ORIGIN=.*#CLIENT_ORIGIN=$proto://$DOMAIN#" "$ENV_FILE"
    [[ "$USE_TLS" == "1" ]] && sed -i -e "s/^COOKIE_SECURE=.*/COOKIE_SECURE=1/" -e "s/^TRUST_PROXY=.*/TRUST_PROXY=1/" "$ENV_FILE"
    [[ "$USE_TLS" != "1" ]] && sed -i -e "s/^TRUST_PROXY=.*/TRUST_PROXY=1/" "$ENV_FILE"
  fi
  chown "$APP_USER" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
fi
env_value() { grep -E "^$1=" "$ENV_FILE" | tail -n1 | cut -d= -f2-; }
DB_NAME="$(env_value DB_NAME)"; DB_USER="$(env_value DB_USER)"; DB_PASSWORD="$(env_value DB_PASSWORD)"
PORT="$(env_value PORT)"; PORT="${PORT:-4100}"

echo "==> Database"
"$DB_CLI" <<SQL
CREATE DATABASE IF NOT EXISTS \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
CREATE USER IF NOT EXISTS '$DB_USER'@'127.0.0.1' IDENTIFIED BY '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'localhost';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'127.0.0.1';
FLUSH PRIVILEGES;
SQL

echo "==> Dependencies, migrations, client build"
as_app "npm --prefix server ci || npm --prefix server install"
as_app "npm --prefix client ci || npm --prefix client install"
as_app "bash migrations/run-all.sh"
as_app "npm --prefix client run build"

echo "==> Admin account"
admins="$(MYSQL_PWD="$DB_PASSWORD" "$DB_CLI" -u "$DB_USER" -h 127.0.0.1 "$DB_NAME" -N -e "SELECT COUNT(*) FROM users WHERE role='admin'")"
if [[ "$admins" == "0" ]]; then
  as_app "node server/scripts/create-admin.js" </dev/tty
else
  echo "An admin account exists (reset one with: node server/scripts/create-admin.js)."
fi

echo "==> PM2"
as_app "pm2 startOrReload deploy/ecosystem.config.cjs && pm2 save"
env PATH="$PATH" pm2 startup systemd -u "$APP_USER" --hp "$(getent passwd "$APP_USER" | cut -d: -f6)" >/dev/null || true

if [[ -n "$DOMAIN" && -d /etc/nginx/sites-enabled ]] &&
   grep -rlsE "server_name[^;]*[[:space:]]$DOMAIN([[:space:];]|$)" /etc/nginx/sites-enabled/ | grep -qv '/colearn-code$'; then
  echo
  echo "nginx already has a site for $DOMAIN; leaving nginx unchanged so it is not disturbed."
  echo "The app is still running on port $PORT. Use a host name of its own"
  echo "(e.g. DOMAIN=code.$DOMAIN) or reach it through an SSH tunnel:"
  echo "  ssh -L $PORT:127.0.0.1:$PORT <you>@$DOMAIN   then open http://localhost:$PORT"
  DOMAIN=""
fi

if [[ -n "$DOMAIN" ]]; then
  echo "==> nginx for $DOMAIN"
  apt-get install -y nginx
  sed -e "s/__DOMAIN__/$DOMAIN/g" -e "s/__PORT__/$PORT/g" "$ROOT/deploy/nginx.sample.conf" > /etc/nginx/sites-available/colearn-code
  ln -sf /etc/nginx/sites-available/colearn-code /etc/nginx/sites-enabled/colearn-code
  nginx -t && systemctl reload nginx
  if [[ "$USE_TLS" == "1" ]]; then
    : "${ADMIN_EMAIL:?Set ADMIN_EMAIL for certbot}"
    apt-get install -y certbot python3-certbot-nginx
    certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$ADMIN_EMAIL" --redirect
  fi
fi

echo
echo "coLearn-Code is running on port $PORT${DOMAIN:+ (https?://$DOMAIN via nginx)}."
echo "Check: curl -s http://127.0.0.1:$PORT/api/health"
