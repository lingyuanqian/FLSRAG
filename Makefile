# AI Video Platform Makefile

.PHONY: help install dev build test clean deploy

# Default target
help:
	@echo "AI视频平台 - 可用命令:"
	@echo ""
	@echo "开发环境:"
	@echo "  install     - 安装所有依赖"
	@echo "  dev         - 启动开发环境"
	@echo "  build       - 构建所有项目"
	@echo "  test        - 运行所有测试"
	@echo "  clean       - 清理构建文件"
	@echo ""
	@echo "部署相关:"
	@echo "  docker-up   - 启动Docker服务"
	@echo "  docker-down - 停止Docker服务"
	@echo "  deploy-k8s  - 部署到Kubernetes"
	@echo "  migrate     - 运行数据库迁移"
	@echo ""
	@echo "智能合约:"
	@echo "  compile-contracts - 编译智能合约"
	@echo "  deploy-contracts  - 部署智能合约"
	@echo "  test-contracts    - 测试智能合约"

# 安装依赖
install:
	@echo "📦 安装项目依赖..."
	npm install
	cd backend && npm install
	cd frontend && npm install
	cd mobile && npm install
	cd smart-contracts && npm install
	cd ai-services && pip install -r requirements.txt
	@echo "✅ 依赖安装完成"

# 开发环境
dev:
	@echo "🚀 启动开发环境..."
	docker-compose up -d postgres redis milvus kafka
	@echo "⏳ 等待数据库启动..."
	sleep 10
	$(MAKE) migrate
	npm run dev

# 构建项目
build:
	@echo "🔨 构建所有项目..."
	cd backend && npm run build
	cd frontend && npm run build
	cd smart-contracts && npm run compile
	@echo "✅ 构建完成"

# 运行测试
test:
	@echo "🧪 运行测试..."
	cd backend && npm run test
	cd frontend && npm run test
	cd smart-contracts && npm run test
	@echo "✅ 测试完成"

# 清理
clean:
	@echo "🧹 清理构建文件..."
	cd backend && rm -rf dist node_modules/.cache
	cd frontend && rm -rf build
	cd smart-contracts && rm -rf artifacts cache
	docker system prune -f
	@echo "✅ 清理完成"

# Docker相关
docker-up:
	@echo "🐳 启动Docker服务..."
	docker-compose up -d

docker-down:
	@echo "🐳 停止Docker服务..."
	docker-compose down

docker-build:
	@echo "🐳 构建Docker镜像..."
	docker-compose build

# 数据库相关
migrate:
	@echo "🗄️ 运行数据库迁移..."
	cd backend && npm run migration:run

seed:
	@echo "🌱 初始化种子数据..."
	cd backend && npm run seed

db-reset:
	@echo "🔄 重置数据库..."
	docker-compose down postgres
	docker volume rm ai-video-platform_postgres_data || true
	docker-compose up -d postgres
	sleep 10
	$(MAKE) migrate
	$(MAKE) seed

# Kubernetes部署
deploy-k8s:
	@echo "☸️ 部署到Kubernetes..."
	kubectl apply -f kubernetes/namespace.yaml
	kubectl apply -f kubernetes/configmap.yaml
	kubectl apply -f kubernetes/secrets.yaml
	kubectl apply -f kubernetes/postgres.yaml
	kubectl apply -f kubernetes/redis.yaml
	kubectl apply -f kubernetes/backend.yaml
	kubectl apply -f kubernetes/ai-services.yaml
	kubectl apply -f kubernetes/frontend.yaml
	@echo "✅ Kubernetes部署完成"

# 智能合约相关
compile-contracts:
	@echo "📜 编译智能合约..."
	cd smart-contracts && npm run compile

deploy-contracts:
	@echo "📜 部署智能合约..."
	cd smart-contracts && npm run deploy:testnet

deploy-contracts-mainnet:
	@echo "📜 部署智能合约到主网..."
	cd smart-contracts && npm run deploy:mainnet

test-contracts:
	@echo "📜 测试智能合约..."
	cd smart-contracts && npm run test

# 监控和日志
logs-backend:
	kubectl logs -f deployment/backend -n ai-video-platform

logs-ai:
	kubectl logs -f deployment/ai-services -n ai-video-platform

logs-frontend:
	kubectl logs -f deployment/frontend -n ai-video-platform

# 健康检查
health-check:
	@echo "🏥 检查服务健康状态..."
	@curl -f http://localhost:3000/api/v1/health || echo "❌ Backend unhealthy"
	@curl -f http://localhost:8001/health || echo "❌ AI Services unhealthy"
	@curl -f http://localhost:3001 || echo "❌ Frontend unhealthy"

# 性能测试
load-test:
	@echo "⚡ 运行负载测试..."
	# TODO: 添加负载测试脚本

# 安全扫描
security-scan:
	@echo "🔒 运行安全扫描..."
	# TODO: 添加安全扫描脚本

# 备份数据库
backup-db:
	@echo "💾 备份数据库..."
	kubectl exec -n ai-video-platform deployment/postgres -- pg_dump -U postgres ai_video_platform > backup_$(shell date +%Y%m%d_%H%M%S).sql

# 恢复数据库
restore-db:
	@echo "🔄 恢复数据库..."
	@echo "请指定备份文件: make restore-db BACKUP_FILE=backup_20240101_120000.sql"
	kubectl exec -i -n ai-video-platform deployment/postgres -- psql -U postgres ai_video_platform < $(BACKUP_FILE)

# 更新配置
update-config:
	@echo "⚙️ 更新配置..."
	kubectl apply -f kubernetes/configmap.yaml
	kubectl rollout restart deployment/backend -n ai-video-platform
	kubectl rollout restart deployment/ai-services -n ai-video-platform

# 扩容
scale-backend:
	kubectl scale deployment backend --replicas=5 -n ai-video-platform

scale-ai:
	kubectl scale deployment ai-services --replicas=3 -n ai-video-platform

# 监控
monitor:
	@echo "📊 启动监控面板..."
	kubectl port-forward -n monitoring service/grafana 3000:80 &
	kubectl port-forward -n monitoring service/prometheus 9090:9090 &
	@echo "Grafana: http://localhost:3000"
	@echo "Prometheus: http://localhost:9090"

# 开发工具
format:
	@echo "🎨 格式化代码..."
	cd backend && npm run format
	cd frontend && npm run format || true
	cd ai-services && black . && flake8 .

lint:
	@echo "🔍 代码检查..."
	cd backend && npm run lint
	cd frontend && npm run lint || true
	cd ai-services && flake8 .

# 发布
release:
	@echo "🚀 准备发布..."
	@echo "当前版本: $(shell cat package.json | grep version | cut -d '"' -f 4)"
	@echo "请确保所有测试通过并更新版本号"
	$(MAKE) test
	$(MAKE) build
	$(MAKE) docker-build
	@echo "✅ 发布准备完成"

# 快速启动
quick-start:
	@echo "⚡ 快速启动开发环境..."
	$(MAKE) docker-up
	sleep 15
	$(MAKE) migrate
	$(MAKE) seed
	npm run dev