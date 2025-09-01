#!/bin/bash

# AI Video Platform 启动脚本
# 一键启动整个开发环境

set -e

echo "🎬 AI视频平台启动脚本"
echo "========================"

# 颜色定义
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查依赖
check_dependencies() {
    log_info "检查系统依赖..."
    
    # 检查Node.js
    if ! command -v node &> /dev/null; then
        log_error "Node.js 未安装，请先安装 Node.js 18+"
        exit 1
    fi
    
    # 检查npm
    if ! command -v npm &> /dev/null; then
        log_error "npm 未安装"
        exit 1
    fi
    
    # 检查Python
    if ! command -v python3 &> /dev/null; then
        log_error "Python3 未安装，请先安装 Python 3.9+"
        exit 1
    fi
    
    # 检查pip
    if ! command -v pip3 &> /dev/null; then
        log_error "pip3 未安装"
        exit 1
    fi
    
    # 检查Docker
    if ! command -v docker &> /dev/null; then
        log_error "Docker 未安装，请先安装 Docker"
        exit 1
    fi
    
    # 检查docker-compose
    if ! command -v docker-compose &> /dev/null; then
        log_error "docker-compose 未安装"
        exit 1
    fi
    
    log_success "所有依赖检查通过"
}

# 检查环境变量
check_env() {
    log_info "检查环境配置..."
    
    if [ ! -f .env ]; then
        log_warning ".env 文件不存在，从模板创建..."
        cp .env.example .env
        log_warning "请编辑 .env 文件，配置必要的API密钥"
        log_warning "主要需要配置："
        echo "  - OPENAI_API_KEY (用于AI文本生成)"
        echo "  - HUGGINGFACE_TOKEN (用于AI模型)"
        echo "  - AWS_ACCESS_KEY_ID 和 AWS_SECRET_ACCESS_KEY (用于文件存储)"
        echo "  - STRIPE_SECRET_KEY (用于支付，可选)"
        echo ""
        read -p "是否现在编辑 .env 文件？(y/n): " edit_env
        if [ "$edit_env" = "y" ]; then
            ${EDITOR:-nano} .env
        fi
    fi
    
    log_success "环境配置检查完成"
}

# 安装依赖
install_dependencies() {
    log_info "安装项目依赖..."
    
    # 安装根目录依赖
    log_info "安装根目录依赖..."
    npm install
    
    # 安装后端依赖
    log_info "安装后端依赖..."
    cd backend
    npm install
    cd ..
    
    # 安装前端依赖
    log_info "安装前端依赖..."
    cd frontend
    npm install
    cd ..
    
    # 安装移动端依赖
    log_info "安装移动端依赖..."
    cd mobile
    npm install
    cd ..
    
    # 安装智能合约依赖
    log_info "安装智能合约依赖..."
    cd smart-contracts
    npm install
    cd ..
    
    # 安装AI服务依赖
    log_info "安装AI服务依赖..."
    cd ai-services
    pip3 install -r requirements.txt
    cd ..
    
    log_success "所有依赖安装完成"
}

# 启动基础设施
start_infrastructure() {
    log_info "启动基础设施服务..."
    
    # 启动数据库、Redis、向量数据库等
    docker-compose up -d postgres redis milvus kafka
    
    log_info "等待数据库启动..."
    sleep 15
    
    # 检查服务状态
    if ! docker-compose ps | grep -q "postgres.*Up"; then
        log_error "PostgreSQL 启动失败"
        exit 1
    fi
    
    if ! docker-compose ps | grep -q "redis.*Up"; then
        log_error "Redis 启动失败"
        exit 1
    fi
    
    log_success "基础设施启动完成"
}

# 初始化数据库
init_database() {
    log_info "初始化数据库..."
    
    cd backend
    
    # 生成Prisma客户端
    npx prisma generate
    
    # 运行数据库迁移
    npx prisma migrate deploy
    
    # 初始化种子数据
    npx prisma db seed
    
    cd ..
    
    log_success "数据库初始化完成"
}

# 启动应用服务
start_services() {
    log_info "启动应用服务..."
    
    # 使用并发启动所有服务
    npm run dev &
    
    log_info "等待服务启动..."
    sleep 10
    
    log_success "应用服务启动完成"
}

# 健康检查
health_check() {
    log_info "执行健康检查..."
    
    # 检查后端API
    if curl -f http://localhost:3000/api/v1/health > /dev/null 2>&1; then
        log_success "✅ 后端API服务正常"
    else
        log_warning "⚠️ 后端API服务可能还在启动中"
    fi
    
    # 检查AI服务
    if curl -f http://localhost:8001/health > /dev/null 2>&1; then
        log_success "✅ AI服务正常"
    else
        log_warning "⚠️ AI服务可能还在启动中"
    fi
    
    # 检查前端
    if curl -f http://localhost:3001 > /dev/null 2>&1; then
        log_success "✅ 前端服务正常"
    else
        log_warning "⚠️ 前端服务可能还在启动中"
    fi
}

# 显示访问信息
show_access_info() {
    echo ""
    echo "🎉 AI视频平台启动成功！"
    echo "=========================="
    echo ""
    echo "📱 访问地址："
    echo "  前端应用:    http://localhost:3001"
    echo "  后端API:     http://localhost:3000/api/v1"
    echo "  API文档:     http://localhost:3000/api"
    echo "  AI服务:      http://localhost:8001"
    echo ""
    echo "🗄️ 数据库："
    echo "  PostgreSQL:  localhost:5432"
    echo "  Redis:       localhost:6379"
    echo "  Milvus:      localhost:19530"
    echo ""
    echo "👤 测试账户："
    echo "  邮箱:        creator@example.com"
    echo "  密码:        password123"
    echo ""
    echo "🛠️ 开发工具："
    echo "  数据库管理:  npx prisma studio (在backend目录下)"
    echo "  日志查看:    docker-compose logs -f"
    echo "  停止服务:    docker-compose down"
    echo ""
    echo "📚 更多信息："
    echo "  项目文档:    ./docs/"
    echo "  API文档:     ./docs/API.md"
    echo "  部署指南:    ./docs/DEPLOYMENT.md"
    echo "  贡献指南:    ./CONTRIBUTING.md"
    echo ""
}

# 清理函数
cleanup() {
    echo ""
    log_info "正在清理..."
    # 这里可以添加清理逻辑
}

# 信号处理
trap cleanup EXIT

# 主函数
main() {
    echo "🚀 开始启动AI视频平台开发环境..."
    echo ""
    
    # 检查是否在项目根目录
    if [ ! -f "package.json" ] || [ ! -d "backend" ]; then
        log_error "请在项目根目录下运行此脚本"
        exit 1
    fi
    
    # 执行启动流程
    check_dependencies
    check_env
    
    # 询问是否需要安装依赖
    if [ ! -d "node_modules" ] || [ ! -d "backend/node_modules" ]; then
        log_info "检测到依赖未安装"
        read -p "是否安装依赖？这可能需要几分钟 (y/n): " install_deps
        if [ "$install_deps" = "y" ]; then
            install_dependencies
        fi
    fi
    
    start_infrastructure
    init_database
    start_services
    
    # 等待服务完全启动
    sleep 20
    
    health_check
    show_access_info
    
    # 保持脚本运行
    log_info "按 Ctrl+C 停止所有服务"
    wait
}

# 命令行参数处理
case "${1:-main}" in
    "deps")
        check_dependencies
        ;;
    "install")
        install_dependencies
        ;;
    "infra")
        start_infrastructure
        ;;
    "db")
        init_database
        ;;
    "services")
        start_services
        ;;
    "health")
        health_check
        ;;
    "main"|*)
        main
        ;;
esac