#!/bin/sh
set -eu
if [ "$#" -ne 1 ]; then echo "Использование: sh server/make-certs.sh <IP-ноутбука-в-Wi-Fi>" >&2; exit 1; fi
case "$1" in *[!0-9.]*|'') echo "Нужен IPv4-адрес локальной сети" >&2; exit 1 ;; esac
mkdir -p certs
chmod 700 certs
if [ ! -f certs/ca.key ]; then
  openssl req -x509 -newkey rsa:3072 -sha256 -nodes -days 365 -subj '/CN=Stylometry local lab CA' -keyout certs/ca.key -out certs/ca.crt
fi
openssl req -newkey rsa:3072 -nodes -subj '/CN=stylometry.local' -keyout certs/server.key -out certs/server.csr
cat > certs/server.ext <<EOF
subjectAltName=IP:$1,DNS:localhost,IP:127.0.0.1
extendedKeyUsage=serverAuth
keyUsage=digitalSignature,keyEncipherment
EOF
openssl x509 -req -in certs/server.csr -CA certs/ca.crt -CAkey certs/ca.key -CAcreateserial -out certs/server.crt -days 30 -sha256 -extfile certs/server.ext
chmod 600 certs/*.key
echo "Сертификат для $1 готов. На телефоне установите и доверьте только certs/ca.crt; приватные ключи не переносите."
