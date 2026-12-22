#!/usr/bin/env bash
# Tworzy .env z losowymi sekretami. Nie nadpisuje istniejącego pliku.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -e .env ] && { echo ".env już istnieje, nic nie zmieniam."; exit 0; }
rnd() { openssl rand -hex 24; }
sed \
  -e "s|^MYSQL_ROOT_PASSWORD=.*|MYSQL_ROOT_PASSWORD=$(rnd)|" \
  -e "s|^MYSQL_APP_PASSWORD=.*|MYSQL_APP_PASSWORD=$(rnd)|" \
  -e "s|^JWT_SECRET=.*|JWT_SECRET=$(rnd)|" \
  -e "s|^RESET_TOKEN=.*|RESET_TOKEN=$(rnd)|" \
  .env.example > .env
chmod 600 .env
echo "Utworzono .env. RESET_TOKEN wpisz też w sekretach GitHub (RESET_TOKEN)."
