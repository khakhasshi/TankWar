#!/bin/bash

echo "🎮 霓虹坦克大战 - 快速启动脚本"
echo "================================"
echo ""

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "❌ 未检测到 Node.js，请先安装 Node.js"
    echo "访问: https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js 版本: $(node -v)"
echo ""

# 检查依赖
if [ ! -d "node_modules" ]; then
    echo "📦 安装依赖..."
    npm install
    echo ""
fi

echo "🚀 启动服务器..."
echo ""
echo "📍 单人模式: http://localhost:3000/index.html"
echo "📍 联机模式: http://localhost:3000/online.html"
echo ""
echo "按 Ctrl+C 停止服务器"
echo ""

npm start
