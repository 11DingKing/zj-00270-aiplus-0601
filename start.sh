#!/bin/bash

set -e

echo "🚀 人工智能+揭榜挂帅 一键启动脚本"
echo "=================================="

# 颜色定义
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# 检查 Node.js
if ! command -v node &> /dev/null; then
  echo -e "${RED}❌ 未检测到 Node.js，请先安装 Node.js 16+${NC}"
  echo "   下载地址: https://nodejs.org/"
  exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
  echo -e "${RED}❌ Node.js 版本过低 (v$NODE_VERSION.x)，需要 16+${NC}"
  exit 1
fi
echo -e "${GREEN}✓ Node.js 版本检查通过: $(node -v)${NC}"

# 检查 npm
if ! command -v npm &> /dev/null; then
  echo -e "${RED}❌ 未检测到 npm${NC}"
  exit 1
fi
echo -e "${GREEN}✓ npm 版本检查通过: $(npm -v)${NC}"

# 安装依赖
echo ""
echo "📦 安装项目依赖..."
if [ ! -d "node_modules" ]; then
  npm install
  echo -e "${GREEN}✓ 依赖安装完成${NC}"
else
  echo -e "${YELLOW}ℹ  检测到 node_modules，跳过安装${NC}"
fi

# 初始化数据目录
echo ""
echo "🗂️  准备数据目录..."
mkdir -p data
echo -e "${GREEN}✓ 数据目录已准备${NC}"

# 检查端口
PORT=3200
if lsof -Pi :$PORT -sTCP:LISTEN -t >/dev/null 2>&1; then
  echo -e "${YELLOW}⚠️  端口 $PORT 已被占用，请先关闭占用程序${NC}"
  read -p "是否继续？(y/n): " -n 1 -r
  echo
  if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    exit 1
  fi
fi

# 启动服务
echo ""
echo "🎯 启动揭榜挂帅服务..."
echo "   服务地址: http://localhost:$PORT"
echo "   API文档:  http://localhost:$PORT/"
echo "   健康检查: http://localhost:$PORT/api/health"
echo ""
echo "   按 Ctrl+C 停止服务"
echo ""

node server.js
