# 部署指南

## 概述

本文档详细介绍了AI视频平台的部署流程，包括开发环境、测试环境和生产环境的配置。

## 系统要求

### 最小配置
- **CPU**: 4核
- **内存**: 8GB RAM
- **存储**: 100GB SSD
- **GPU**: NVIDIA GTX 1060 或更高（用于AI推理）

### 推荐配置（生产环境）
- **CPU**: 16核
- **内存**: 32GB RAM
- **存储**: 500GB NVMe SSD
- **GPU**: NVIDIA RTX 4090 或 Tesla V100
- **网络**: 1Gbps带宽

## 开发环境部署

### 1. 环境准备

```bash
# 安装必要工具
sudo apt update
sudo apt install -y docker.io docker-compose nodejs npm python3 python3-pip

# 安装Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# 验证安装
node --version
npm --version
docker --version
python3 --version
```

### 2. 克隆项目

```bash
git clone https://github.com/your-org/ai-video-platform.git
cd ai-video-platform
```

### 3. 环境配置

```bash
# 复制环境变量文件
cp .env.example .env

# 编辑环境变量
nano .env
```

关键环境变量：
```bash
# 数据库
DATABASE_URL=postgresql://postgres:postgres123@localhost:5432/ai_video_platform
REDIS_URL=redis://localhost:6379

# JWT密钥
JWT_SECRET=your-super-secret-jwt-key

# AI服务API密钥
OPENAI_API_KEY=your-openai-api-key
HUGGINGFACE_TOKEN=your-huggingface-token

# 云存储
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
S3_BUCKET=ai-video-platform-storage

# 支付
STRIPE_SECRET_KEY=sk_test_your-stripe-secret-key
```

### 4. 快速启动

```bash
# 使用Makefile快速启动
make quick-start

# 或手动启动
make install
make docker-up
sleep 15
make migrate
make seed
npm run dev
```

### 5. 访问应用

- **前端**: http://localhost:3001
- **后端API**: http://localhost:3000/api/v1
- **API文档**: http://localhost:3000/api
- **AI服务**: http://localhost:8001

## 生产环境部署

### 1. 服务器准备

#### 系统配置
```bash
# 更新系统
sudo apt update && sudo apt upgrade -y

# 安装Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh
sudo usermod -aG docker $USER

# 安装Kubernetes
curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
sudo install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl

# 安装Helm
curl https://baltocdn.com/helm/signing.asc | gpg --dearmor | sudo tee /usr/share/keyrings/helm.gpg > /dev/null
echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/helm.gpg] https://baltocdn.com/helm/stable/debian/ all main" | sudo tee /etc/apt/sources.list.d/helm-stable-debian.list
sudo apt-get update
sudo apt-get install helm
```

#### GPU支持（如果有GPU）
```bash
# 安装NVIDIA驱动
sudo apt install nvidia-driver-525

# 安装NVIDIA Container Toolkit
distribution=$(. /etc/os-release;echo $ID$VERSION_ID)
curl -s -L https://nvidia.github.io/nvidia-docker/gpgkey | sudo apt-key add -
curl -s -L https://nvidia.github.io/nvidia-docker/$distribution/nvidia-docker.list | sudo tee /etc/apt/sources.list.d/nvidia-docker.list

sudo apt-get update && sudo apt-get install -y nvidia-container-toolkit
sudo systemctl restart docker
```

### 2. 数据库设置

#### PostgreSQL配置
```bash
# 创建专用数据库服务器或使用云服务
# 推荐使用 AWS RDS, Google Cloud SQL 或 Azure Database

# 如果自建数据库
docker run -d \
  --name postgres-prod \
  -e POSTGRES_DB=ai_video_platform \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=your-secure-password \
  -v postgres_data:/var/lib/postgresql/data \
  -p 5432:5432 \
  postgres:15

# 运行迁移
cd backend
npm run migration:run
```

#### Redis配置
```bash
# 推荐使用 Redis Cloud 或 AWS ElastiCache
# 如果自建
docker run -d \
  --name redis-prod \
  -v redis_data:/data \
  -p 6379:6379 \
  redis:7-alpine redis-server --appendonly yes
```

### 3. Kubernetes部署

#### 准备集群
```bash
# 如果使用云服务
# AWS EKS, Google GKE, Azure AKS

# 或者使用kubeadm搭建集群
sudo kubeadm init --pod-network-cidr=10.244.0.0/16
mkdir -p $HOME/.kube
sudo cp -i /etc/kubernetes/admin.conf $HOME/.kube/config
sudo chown $(id -u):$(id -g) $HOME/.kube/config

# 安装网络插件
kubectl apply -f https://raw.githubusercontent.com/coreos/flannel/master/Documentation/kube-flannel.yml
```

#### 部署应用
```bash
# 构建和推送镜像
export DOCKER_REGISTRY=your-registry.com
make build
docker tag ai-video-platform/backend:latest $DOCKER_REGISTRY/ai-video-platform/backend:latest
docker tag ai-video-platform/frontend:latest $DOCKER_REGISTRY/ai-video-platform/frontend:latest
docker tag ai-video-platform/ai-services:latest $DOCKER_REGISTRY/ai-video-platform/ai-services:latest

docker push $DOCKER_REGISTRY/ai-video-platform/backend:latest
docker push $DOCKER_REGISTRY/ai-video-platform/frontend:latest
docker push $DOCKER_REGISTRY/ai-video-platform/ai-services:latest

# 更新Kubernetes配置中的镜像地址
sed -i "s|ai-video-platform/|$DOCKER_REGISTRY/ai-video-platform/|g" kubernetes/*.yaml

# 部署到Kubernetes
make deploy-k8s
```

#### 配置Ingress和SSL
```bash
# 安装nginx-ingress
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx
helm install nginx-ingress ingress-nginx/ingress-nginx

# 安装cert-manager
helm repo add jetstack https://charts.jetstack.io
helm install cert-manager jetstack/cert-manager \
  --namespace cert-manager \
  --create-namespace \
  --set installCRDs=true

# 配置Let's Encrypt
kubectl apply -f - <<EOF
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: letsencrypt-prod
spec:
  acme:
    server: https://acme-v02.api.letsencrypt.org/directory
    email: admin@aivideoplatform.com
    privateKeySecretRef:
      name: letsencrypt-prod
    solvers:
    - http01:
        ingress:
          class: nginx
EOF
```

### 4. 监控和日志

#### 安装监控栈
```bash
# 安装Prometheus和Grafana
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm install monitoring prometheus-community/kube-prometheus-stack \
  --namespace monitoring \
  --create-namespace \
  --set grafana.adminPassword=your-admin-password

# 安装ELK栈（可选）
helm repo add elastic https://helm.elastic.co
helm install elasticsearch elastic/elasticsearch --namespace logging --create-namespace
helm install kibana elastic/kibana --namespace logging
```

#### 配置告警
```bash
# 配置Alertmanager
kubectl apply -f - <<EOF
apiVersion: v1
kind: ConfigMap
metadata:
  name: alertmanager-config
  namespace: monitoring
data:
  alertmanager.yml: |
    global:
      smtp_smarthost: 'smtp.gmail.com:587'
      smtp_from: 'alerts@aivideoplatform.com'
    route:
      group_by: ['alertname']
      group_wait: 10s
      group_interval: 10s
      repeat_interval: 1h
      receiver: 'web.hook'
    receivers:
    - name: 'web.hook'
      email_configs:
      - to: 'admin@aivideoplatform.com'
        subject: '[AI Video Platform] Alert: {{ .GroupLabels.alertname }}'
        body: |
          {{ range .Alerts }}
          Alert: {{ .Annotations.summary }}
          Description: {{ .Annotations.description }}
          {{ end }}
EOF
```

### 5. 智能合约部署

```bash
cd smart-contracts

# 配置网络
export ETHEREUM_RPC_URL=https://mainnet.infura.io/v3/your-project-id
export POLYGON_RPC_URL=https://polygon-rpc.com
export PRIVATE_KEY=your-deployment-private-key

# 部署合约
npm run deploy:mainnet

# 验证合约
npm run verify
```

## 性能优化

### 1. 数据库优化

```sql
-- 创建索引
CREATE INDEX CONCURRENTLY idx_videos_creator_status ON videos(creator_id, status);
CREATE INDEX CONCURRENTLY idx_videos_published_at ON videos(published_at DESC);
CREATE INDEX CONCURRENTLY idx_analytics_entity_date ON analytics(entity_type, entity_id, date);

-- 配置连接池
-- 在 DATABASE_URL 中添加连接池参数
-- ?pool_max_conns=20&pool_min_conns=5
```

### 2. 缓存配置

```bash
# Redis配置优化
echo 'maxmemory 2gb' >> /etc/redis/redis.conf
echo 'maxmemory-policy allkeys-lru' >> /etc/redis/redis.conf
systemctl restart redis
```

### 3. CDN配置

```bash
# 配置CloudFlare或AWS CloudFront
# 缓存静态资源和视频文件
# 启用Gzip压缩和Brotli压缩
```

## 安全配置

### 1. 网络安全

```bash
# 配置防火墙
sudo ufw enable
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw deny 3000/tcp  # 只允许内部访问
sudo ufw deny 8001/tcp  # 只允许内部访问
```

### 2. 应用安全

```bash
# 设置强密码
export JWT_SECRET=$(openssl rand -base64 32)
export DATABASE_PASSWORD=$(openssl rand -base64 32)

# 配置HTTPS
# 使用Let's Encrypt或购买SSL证书

# 启用安全头
# 在nginx或应用层配置CSP, HSTS等
```

### 3. 数据安全

```bash
# 定期备份
0 2 * * * /usr/local/bin/backup-database.sh

# 加密敏感数据
# 在应用层实现字段级加密

# 访问控制
# 配置IAM策略和RBAC
```

## 故障排除

### 常见问题

#### 1. 数据库连接失败
```bash
# 检查数据库状态
kubectl logs -n ai-video-platform deployment/postgres

# 检查网络连接
kubectl exec -it deployment/backend -n ai-video-platform -- ping postgres-service
```

#### 2. AI服务启动失败
```bash
# 检查GPU资源
kubectl describe nodes | grep -A 5 "nvidia.com/gpu"

# 检查模型下载
kubectl logs -n ai-video-platform deployment/ai-services
```

#### 3. 前端无法访问后端
```bash
# 检查Ingress配置
kubectl get ingress -n ai-video-platform

# 检查DNS解析
nslookup api.aivideoplatform.com
```

### 日志查看

```bash
# 查看所有服务日志
kubectl logs -f deployment/backend -n ai-video-platform
kubectl logs -f deployment/ai-services -n ai-video-platform
kubectl logs -f deployment/frontend -n ai-video-platform

# 查看事件
kubectl get events -n ai-video-platform --sort-by='.lastTimestamp'
```

### 性能调优

```bash
# 扩容服务
kubectl scale deployment backend --replicas=5 -n ai-video-platform

# 查看资源使用
kubectl top pods -n ai-video-platform
kubectl top nodes

# HPA自动扩容
kubectl apply -f - <<EOF
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: backend-hpa
  namespace: ai-video-platform
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: backend
  minReplicas: 3
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
EOF
```

## 维护操作

### 1. 更新部署

```bash
# 更新镜像
docker build -t ai-video-platform/backend:v1.1.0 ./backend
docker push $DOCKER_REGISTRY/ai-video-platform/backend:v1.1.0

# 滚动更新
kubectl set image deployment/backend backend=$DOCKER_REGISTRY/ai-video-platform/backend:v1.1.0 -n ai-video-platform

# 检查更新状态
kubectl rollout status deployment/backend -n ai-video-platform
```

### 2. 数据库维护

```bash
# 备份数据库
make backup-db

# 运行新迁移
kubectl exec -it deployment/backend -n ai-video-platform -- npm run migration:run

# 数据库性能分析
kubectl exec -it deployment/postgres -n ai-video-platform -- psql -U postgres -d ai_video_platform -c "
SELECT schemaname,tablename,attname,n_distinct,correlation 
FROM pg_stats 
WHERE tablename IN ('videos', 'users', 'ai_models') 
ORDER BY n_distinct DESC;
"
```

### 3. 监控和告警

```bash
# 访问Grafana
kubectl port-forward -n monitoring service/monitoring-grafana 3000:80

# 查看Prometheus指标
kubectl port-forward -n monitoring service/monitoring-kube-prometheus-prometheus 9090:9090

# 配置自定义告警规则
kubectl apply -f monitoring/alert-rules.yaml
```

## 灾难恢复

### 1. 备份策略

```bash
# 数据库备份（每日）
0 2 * * * kubectl exec -n ai-video-platform deployment/postgres -- pg_dump -U postgres ai_video_platform | gzip > /backups/db_$(date +\%Y\%m\%d).sql.gz

# 文件备份（每周）
0 3 * * 0 aws s3 sync s3://ai-video-platform-storage /backups/files/

# 配置备份（每次部署后）
kubectl get all,configmaps,secrets -n ai-video-platform -o yaml > /backups/k8s-config.yaml
```

### 2. 恢复流程

```bash
# 恢复数据库
kubectl exec -i -n ai-video-platform deployment/postgres -- psql -U postgres ai_video_platform < backup.sql

# 恢复配置
kubectl apply -f /backups/k8s-config.yaml

# 恢复文件
aws s3 sync /backups/files/ s3://ai-video-platform-storage
```

## 扩容指南

### 1. 水平扩容

```bash
# 扩容后端服务
kubectl scale deployment backend --replicas=10 -n ai-video-platform

# 扩容AI服务（需要GPU节点）
kubectl scale deployment ai-services --replicas=5 -n ai-video-platform

# 配置负载均衡
kubectl apply -f load-balancer.yaml
```

### 2. 垂直扩容

```bash
# 增加资源限制
kubectl patch deployment backend -n ai-video-platform -p '
{
  "spec": {
    "template": {
      "spec": {
        "containers": [{
          "name": "backend",
          "resources": {
            "requests": {"memory": "1Gi", "cpu": "500m"},
            "limits": {"memory": "4Gi", "cpu": "2"}
          }
        }]
      }
    }
  }
}'
```

### 3. 数据库扩容

```bash
# 读写分离
# 配置主从复制
# 使用连接池和读写分离中间件

# 分片（如果数据量很大）
# 按用户ID或时间分片
# 使用Citus或类似解决方案
```

## 成本优化

### 1. 资源优化

```bash
# 使用Spot实例（AWS）
# 配置节点自动缩放
# 优化镜像大小

# 多阶段构建
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

FROM node:18-alpine AS runtime
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY . .
CMD ["npm", "start"]
```

### 2. 存储优化

```bash
# 使用对象存储
# 配置CDN缓存
# 压缩和优化媒体文件

# 清理旧数据
kubectl create job --from=cronjob/cleanup-old-data cleanup-$(date +%s) -n ai-video-platform
```

## 安全检查清单

- [ ] 所有密码和密钥已更改
- [ ] HTTPS已启用
- [ ] 防火墙已配置
- [ ] 数据库访问受限
- [ ] API速率限制已设置
- [ ] 输入验证已实现
- [ ] 日志记录已配置
- [ ] 备份策略已实施
- [ ] 监控告警已设置
- [ ] 安全扫描已通过

## 联系支持

如果在部署过程中遇到问题：

- 📧 技术支持: tech-support@aivideoplatform.com
- 📖 详细文档: https://docs.aivideoplatform.com
- 💬 社区支持: https://discord.gg/aivideoplatform
- 🐛 问题反馈: https://github.com/your-org/ai-video-platform/issues