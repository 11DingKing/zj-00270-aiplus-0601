#!/bin/bash

echo "🛑 停止 Docker 服务..."

if command -v docker-compose &> /dev/null; then
  docker-compose down
else
  docker compose down
fi

echo "✅ 服务已停止"
