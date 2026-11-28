#!/usr/bin/env bash
# Veritabanı yedeği: döküm → gzip → AES-256 ile şifreleme. Parola ve anahtar ortam değişkeninden gelir, komut satırına yazılmaz.
# Kullanım: DB_HOST=.. DB_PORT=.. DB_USER=.. DB_NAME=.. MYSQL_PWD=.. YEDEK_ANAHTAR_DOSYASI=.. scripts/yedek.sh hedef.sql.gz.enc
set -euo pipefail
OUT="${1:?hedef dosya}"
: "${DB_HOST:?}" "${DB_USER:?}" "${DB_NAME:?}" "${MYSQL_PWD:?}" "${YEDEK_ANAHTAR_DOSYASI:?}"
DUMP=$(command -v mariadb-dump || command -v mysqldump)
umask 077
"$DUMP" --host="$DB_HOST" --port="${DB_PORT:-3306}" --user="$DB_USER" \
  --single-transaction --routines --triggers --default-character-set=utf8mb4 --skip-comments "$DB_NAME" \
  | gzip -9 \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass "file:$YEDEK_ANAHTAR_DOSYASI" -out "$OUT"
sha256sum "$OUT"
