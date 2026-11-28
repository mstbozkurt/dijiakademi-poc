#!/usr/bin/env bash
# Şifreli yedeği BOŞ bir veritabanına geri yükler. Dolu veritabanına yüklemeyi reddeder.
# Kullanım: DB_HOST=.. DB_PORT=.. DB_USER=.. DB_NAME=.. MYSQL_PWD=.. YEDEK_ANAHTAR_DOSYASI=.. scripts/geri-yukle.sh kaynak.sql.gz.enc
set -euo pipefail
IN="${1:?kaynak dosya}"
: "${DB_HOST:?}" "${DB_USER:?}" "${DB_NAME:?}" "${MYSQL_PWD:?}" "${YEDEK_ANAHTAR_DOSYASI:?}"
CLI=$(command -v mariadb || command -v mysql)
N=$("$CLI" --host="$DB_HOST" --port="${DB_PORT:-3306}" --user="$DB_USER" -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$DB_NAME'")
if [ "$N" != "0" ]; then echo "HATA: $DB_NAME boş değil ($N tablo); geri yükleme durduruldu." >&2; exit 2; fi
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass "file:$YEDEK_ANAHTAR_DOSYASI" -in "$IN" | gunzip \
  | "$CLI" --host="$DB_HOST" --port="${DB_PORT:-3306}" --user="$DB_USER" --default-character-set=utf8mb4 "$DB_NAME"
echo "geri yükleme tamam"
