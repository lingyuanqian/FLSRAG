#!/bin/bash

# AI Video Platform 部署脚本
# 用于自动化部署到生产环境

set -e

echo "🚀 AI视频平台部署脚本启动..."

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 函数定义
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

# 检查必要工具
check_dependencies() {
    log_info "检查部署依赖..."
    
    command -v docker >/dev/null 2>&1 || { log_error "Docker 未安装"; exit 1; }
    command -v kubectl >/dev/null 2>&1 || { log_error "kubectl 未安装"; exit 1; }
    command -v helm >/dev/null 2>&1 || { log_error "Helm 未安装"; exit 1; }
    
    log_success "所有依赖检查通过"
}

# 构建Docker镜像
build_images() {
    log_info "构建Docker镜像..."
    
    # 构建后端镜像
    log_info "构建后端镜像..."
    docker build -t ai-video-platform/backend:latest ./backend
    
    # 构建前端镜像
    log_info "构建前端镜像..."
    docker build -t ai-video-platform/frontend:latest ./frontend
    
    # 构建AI服务镜像
    log_info "构建AI服务镜像..."
    docker build -t ai-video-platform/ai-services:latest ./ai-services
    
    log_success "Docker镜像构建完成"
}

# 推送镜像到仓库
push_images() {
    if [ -n "$DOCKER_REGISTRY" ]; then
        log_info "推送镜像到仓库: $DOCKER_REGISTRY"
        
        docker tag ai-video-platform/backend:latest $DOCKER_REGISTRY/ai-video-platform/backend:latest
        docker tag ai-video-platform/frontend:latest $DOCKER_REGISTRY/ai-video-platform/frontend:latest
        docker tag ai-video-platform/ai-services:latest $DOCKER_REGISTRY/ai-video-platform/ai-services:latest
        
        docker push $DOCKER_REGISTRY/ai-video-platform/backend:latest
        docker push $DOCKER_REGISTRY/ai-video-platform/frontend:latest
        docker push $DOCKER_REGISTRY/ai-video-platform/ai-services:latest
        
        log_success "镜像推送完成"
    else
        log_warning "DOCKER_REGISTRY 未设置，跳过镜像推送"
    fi
}

# 部署到Kubernetes
deploy_to_k8s() {
    log_info "部署到Kubernetes..."
    
    # 创建命名空间
    kubectl apply -f kubernetes/namespace.yaml
    
    # 应用配置
    kubectl apply -f kubernetes/configmap.yaml
    kubectl apply -f kubernetes/secrets.yaml
    
    # 部署数据库和缓存
    kubectl apply -f kubernetes/postgres.yaml
    kubectl apply -f kubernetes/redis.yaml
    
    # 等待数据库就绪
    log_info "等待数据库就绪..."
    kubectl wait --for=condition=ready pod -l app=postgres -n ai-video-platform --timeout=300s
    
    # 运行数据库迁移
    log_info "运行数据库迁移..."
    kubectl run migration-job --image=ai-video-platform/backend:latest --rm -i --restart=Never \
        -n ai-video-platform -- npm run migration:run
    
    # 部署应用服务
    kubectl apply -f kubernetes/backend.yaml
    kubectl apply -f kubernetes/ai-services.yaml
    kubectl apply -f kubernetes/frontend.yaml
    
    # 等待部署完成
    log_info "等待服务部署完成..."
    kubectl wait --for=condition=available deployment/backend -n ai-video-platform --timeout=300s
    kubectl wait --for=condition=available deployment/ai-services -n ai-video-platform --timeout=300s
    kubectl wait --for=condition=available deployment/frontend -n ai-video-platform --timeout=300s
    
    log_success "Kubernetes部署完成"
}

# 部署智能合约
deploy_contracts() {
    log_info "部署智能合约..."
    
    cd smart-contracts
    
    # 编译合约
    npm run compile
    
    # 部署到测试网
    if [ "$DEPLOY_ENV" = "production" ]; then
        log_info "部署到主网..."
        npm run deploy:mainnet
    else
        log_info "部署到测试网..."
        npm run deploy:testnet
    fi
    
    cd ..
    log_success "智能合约部署完成"
}

# 健康检查
health_check() {
    log_info "执行健康检查..."
    
    # 检查后端服务
    if kubectl get pods -n ai-video-platform -l app=backend | grep -q Running; then
        log_success "后端服务运行正常"
    else
        log_error "后端服务异常"
        return 1
    fi
    
    # 检查AI服务
    if kubectl get pods -n ai-video-platform -l app=ai-services | grep -q Running; then
        log_success "AI服务运行正常"
    else
        log_error "AI服务异常"
        return 1
    fi
    
    # 检查前端服务
    if kubectl get pods -n ai-video-platform -l app=frontend | grep -q Running; then
        log_success "前端服务运行正常"
    else
        log_error "前端服务异常"
        return 1
    fi
    
    log_success "所有服务健康检查通过"
}

# 回滚部署
rollback() {
    log_warning "执行回滚操作..."
    
    kubectl rollout undo deployment/backend -n ai-video-platform
    kubectl rollout undo deployment/ai-services -n ai-video-platform
    kubectl rollout undo deployment/frontend -n ai-video-platform
    
    log_success "回滚完成"
}

# 备份数据
backup() {
    log_info "备份数据..."
    
    BACKUP_DIR="backups/$(date +%Y%m%d_%H%M%S)"
    mkdir -p $BACKUP_DIR
    
    # 备份数据库
    kubectl exec -n ai-video-platform deployment/postgres -- pg_dump -U postgres ai_video_platform > $BACKUP_DIR/database.sql
    
    # 备份配置
    kubectl get configmap app-config -n ai-video-platform -o yaml > $BACKUP_DIR/configmap.yaml
    
    log_success "备份完成: $BACKUP_DIR"
}

# 监控设置
setup_monitoring() {
    log_info "设置监控..."
    
    # 安装Prometheus和Grafana
    helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
    helm repo add grafana https://grafana.github.io/helm-charts
    helm repo update
    
    # 创建监控命名空间
    kubectl create namespace monitoring || true
    
    # 安装Prometheus
    helm install prometheus prometheus-community/kube-prometheus-stack \
        --namespace monitoring \
        --set grafana.adminPassword=admin123 \
        --wait
    
    log_success "监控设置完成"
}

# 主部署流程
main() {
    log_info "开始AI视频平台部署流程..."
    
    # 检查环境变量
    if [ -z "$DEPLOY_ENV" ]; then
        DEPLOY_ENV="staging"
        log_warning "DEPLOY_ENV 未设置，默认为 staging"
    fi
    
    log_info "部署环境: $DEPLOY_ENV"
    
    # 执行部署步骤
    check_dependencies
    build_images
    
    if [ "$DEPLOY_ENV" = "production" ]; then
        push_images
    fi
    
    deploy_to_k8s
    
    if [ "$DEPLOY_CONTRACTS" = "true" ]; then
        deploy_contracts
    fi
    
    # 等待服务稳定
    sleep 30
    
    # 健康检查
    if health_check; then
        log_success "🎉 部署成功完成！"
        
        echo ""
        echo "📋 访问信息:"
        echo "前端应用: https://app.aivideoplatform.com"
        echo "API文档: https://api.aivideoplatform.com/api"
        echo "AI服务: https://ai.aivideoplatform.com"
        echo ""
        echo "📊 监控面板:"
        echo "Grafana: kubectl port-forward -n monitoring service/prometheus-grafana 3000:80"
        echo "Prometheus: kubectl port-forward -n monitoring service/prometheus-kube-prometheus-prometheus 9090:9090"
        
    else
        log_error "部署验证失败，请检查日志"
        exit 1
    fi
}

# 命令行参数处理
case "${1:-main}" in
    "check")
        check_dependencies
        ;;
    "build")
        build_images
        ;;
    "deploy")
        deploy_to_k8s
        ;;
    "contracts")
        deploy_contracts
        ;;
    "health")
        health_check
        ;;
    "rollback")
        rollback
        ;;
    "backup")
        backup
        ;;
    "monitoring")
        setup_monitoring
        ;;
    "main"|*)
        main
        ;;
esac