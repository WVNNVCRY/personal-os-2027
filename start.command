#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js не найден. Установи Node.js LTS с https://nodejs.org/ и запусти этот файл снова."
  read -p "Нажми Enter для выхода..."
  exit 1
fi
if [ ! -d node_modules ]; then
  echo "Устанавливаю необходимые компоненты (это нужно сделать только при первом запуске)..."
  npm ci || { echo "Не удалось установить компоненты. Проверь подключение к интернету."; read -p "Нажми Enter для выхода..."; exit 1; }
fi
echo "Запускаю PERSONAL OS 2027..."
npm run dev
