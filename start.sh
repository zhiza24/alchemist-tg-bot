#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ -z "${TELEGRAM_BOT_TOKEN:-}" ]; then
  echo "Ошибка: не задана переменная TELEGRAM_BOT_TOKEN."
  echo "Запуск: TELEGRAM_BOT_TOKEN=<токен_от_BotFather> ./start.sh"
  exit 1
fi
exec node src/index.js
