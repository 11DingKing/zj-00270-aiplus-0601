#!/bin/bash

echo "🔄 重启 Docker 服务..."

if command -v docker-compose &> /dev/null; then
  docker-compose restart
else
  docker compose restart
fi

echo "✅ 服务已重启"
