#!/bin/bash

set -e

echo "🐳 人工智能+揭榜挂帅 Docker 一键启动脚本"
echo "======================================"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# 检查 Docker
if ! command -v docker &> /dev/null; then
  echo -e "${RED}❌ 未检测到 Docker，请先安装 Docker${NC}"
  echo "   下载地址: https://www.docker.com/get-started"
  exit 1
fi
echo -e "${GREEN}✓ Docker 已安装: $(docker -v)${NC}"

# 检查 Docker Compose
if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
  echo -e "${RED}❌ 未检测到 Docker Compose${NC}"
  exit 1
fi
echo -e "${GREEN}✓ Docker Compose 已安装${NC}"

# 创建数据目录
mkdir -p data

# 启动
echo ""
echo "🚀 构建并启动服务..."
if command -v docker-compose &> /dev/null; then
  docker-compose up -d --build
else
  docker compose up -d --build
fi

echo ""
echo "✅ 服务已启动！"
echo "   服务地址: http://localhost:3200"
echo "   API文档:  http://localhost:3200/"
echo "   健康检查: http://localhost:3200/api/health"
echo ""
echo "📋 常用命令:"
echo "   查看日志: ./docker-logs.sh"
echo "   停止服务: ./docker-stop.sh"
echo "   重启服务: ./docker-restart.sh"
