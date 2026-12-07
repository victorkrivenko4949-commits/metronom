#!/usr/bin/env bash
# Заливка сайта в объектное хранилище Selectel (S3-совместимое).
# Это самый дешёвый вариант: статика, хранение ~1-10 ₽/мес.
#
# Что нужно один раз:
#   1. Аккаунт Selectel и сервисный пользователь с ролью на объектное хранилище.
#   2. Ключи доступа (Access Key / Secret Key) — панель Selectel: Управление доступом →
#      Сервисные пользователи → S3-ключи.
#   3. Установленный AWS CLI: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html
#
# Запуск:
#   export AWS_ACCESS_KEY_ID=... AWS_SECRET_ACCESS_KEY=...
#   ./deploy/deploy-selectel-s3.sh metronom
#
# Домен сайта после включения хостинга:
#   https://<bucket>.s3.storage.selcloud.ru/index.html  (или свой домен через CNAME)

set -euo pipefail

BUCKET="${1:-}"
ENDPOINT="${SELECTEL_S3_ENDPOINT:-https://s3.storage.selcloud.ru}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -z "$BUCKET" ]]; then
  echo "Использование: $0 <имя-бакета>" >&2
  exit 1
fi

if ! command -v aws >/dev/null 2>&1; then
  echo "Не найден aws CLI. Установите AWS CLI v2 и повторите." >&2
  exit 1
fi

if [[ -z "${AWS_ACCESS_KEY_ID:-}" || -z "${AWS_SECRET_ACCESS_KEY:-}" ]]; then
  echo "Задайте AWS_ACCESS_KEY_ID и AWS_SECRET_ACCESS_KEY (ключи сервисного пользователя Selectel)." >&2
  exit 1
fi

aws_s3() { aws --endpoint-url "$ENDPOINT" s3 "$@"; }

echo "==> Бакет: $BUCKET"
if ! aws_s3 ls "s3://$BUCKET" >/dev/null 2>&1; then
  echo "==> Создаю бакет и открываю публичное чтение"
  aws_s3 mb "s3://$BUCKET"
  aws_s3api put-bucket-acl --bucket "$BUCKET" --acl public-read 2>/dev/null || true
fi

echo "==> Загружаю файлы сайта"
aws_s3 sync "$ROOT" "s3://$BUCKET" \
  --delete \
  --acl public-read \
  --exclude ".git/*" \
  --exclude "deploy/*" \
  --exclude "*.cjs" \
  --exclude "*.test.js" \
  --exclude "*.test.cjs" \
  --exclude "README*" \
  --cache-control "public, max-age=3600" \
  --no-progress

# index.html — без кэша, чтобы правки подхватывались сразу
aws_s3 cp "$ROOT/index.html" "s3://$BUCKET/index.html" \
  --acl public-read --cache-control "no-cache" --content-type "text/html; charset=utf-8"

echo "==> Включаю режим хостинга статического сайта (если поддерживается API)"
if aws_s3 website "s3://$BUCKET" --index-document index.html --error-document index.html 2>/dev/null; then
  echo "    Готово через API."
else
  echo "    API не принял настройку — включите в панели Selectel:"
  echo "    Объектное хранилище → бакет $BUCKET → Настройки → Хостинг статических сайтов,"
  echo "    индексный документ: index.html"
fi

echo
echo "Готово. Адрес: https://$BUCKET.s3.storage.selcloud.ru/index.html"
