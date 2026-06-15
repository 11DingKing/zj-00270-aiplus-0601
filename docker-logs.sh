#!/bin/bash

echo "📋 查看 Docker 服务日志..."

if command -v docker-compose &> /dev/null; then
  docker-compose logs -f
else
  docker compose logs -f
fi
