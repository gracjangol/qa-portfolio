#!/bin/bash
# Uruchamia się raz, przy pierwszym starcie pustego wolumenu MySQL.
# Tworzy dwie bazy (test, stage) i jednego użytkownika aplikacji z dostępem tylko do nich.
set -e
mysql -uroot -p"$MYSQL_ROOT_PASSWORD" <<SQL
CREATE DATABASE IF NOT EXISTS reservadesk_test  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS reservadesk_stage CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'app'@'%' IDENTIFIED BY '${MYSQL_APP_PASSWORD}';
GRANT ALL PRIVILEGES ON reservadesk_test.*  TO 'app'@'%';
GRANT ALL PRIVILEGES ON reservadesk_stage.* TO 'app'@'%';
FLUSH PRIVILEGES;
SQL
