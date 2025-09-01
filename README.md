# AI Video Platform - 去中心化视频创作与分发平台

## 愿景

- **用户数据与模型归用户所有**：每个人的视频与风格模型都是可授权、可变现的"RWA（真实世界资产）"
- **AI助力普惠**：用大模型把拍摄/剪辑/分发的门槛降到极低，让普通人也能持续获益
- **透明可控的算法**：推荐与变现规则公开可调，用户能"拨动旋钮"决定算法偏好与收益策略

## 核心功能

### AI创作助手 (Video Agent)
- 一键脚本生成、配音、镜头规划
- 自动剪辑、自动字幕、封面生成
- A/B多版本测试

### 个性化模型
- 每位用户拥有个人LoRA适配器/风格模型
- 内容风格与IP形象可一键复用、出租、授权协作

### 可调推荐系统
- 用户可选择"增长/稳健/小众发现/朋友优先"等模式
- 透明显示推荐因子与收益预估

### 数据资产化
- 视频、特征、模型适配器、数据集以"数据NFT/许可证"的方式统一管理
- 双边市场：模型/风格/滤镜/音乐/提示词的创作者市场

## 技术架构

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   React Native  │    │   Web Frontend  │    │   AI Services   │
│   Mobile App    │    │   Dashboard     │    │   (Python)      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌─────────────────┐
                    │   Backend API   │
                    │   (NestJS)      │
                    └─────────────────┘
                                 │
         ┌───────────────────────┼───────────────────────┐
         │                       │                       │
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   PostgreSQL    │    │     Redis       │    │     Milvus      │
│   (Main DB)     │    │   (Cache)       │    │  (Vector DB)    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 快速开始

### 前置要求
- Node.js 18+
- Python 3.9+
- Docker & Docker Compose
- NVIDIA GPU (可选，用于AI推理加速)

### 安装与运行

1. **克隆项目并安装依赖**
```bash
git clone <repository-url>
cd ai-video-platform
cp .env.example .env
# 编辑 .env 文件，填入必要的API密钥
```

2. **启动基础设施**
```bash
docker-compose up -d postgres redis milvus kafka
```

3. **安装依赖**
```bash
npm run setup
```

4. **数据库迁移**
```bash
npm run migrate
npm run seed
```

5. **启动所有服务**
```bash
npm run dev
```

### 访问地址
- 前端应用: http://localhost:3001
- 后端API: http://localhost:3000
- AI服务: http://localhost:8001
- API文档: http://localhost:3000/api

## 项目结构

```
ai-video-platform/
├── backend/                 # NestJS后端API
│   ├── src/
│   │   ├── auth/           # 身份认证
│   │   ├── users/          # 用户管理
│   │   ├── videos/         # 视频管理
│   │   ├── models/         # AI模型管理
│   │   ├── marketplace/    # 市场交易
│   │   ├── recommendations/# 推荐系统
│   │   ├── blockchain/     # 区块链集成
│   │   └── common/         # 公共模块
│   └── prisma/             # 数据库模型
├── frontend/               # React Web前端
│   ├── src/
│   │   ├── components/     # 组件
│   │   ├── pages/          # 页面
│   │   ├── hooks/          # 自定义hooks
│   │   ├── services/       # API服务
│   │   └── utils/          # 工具函数
├── mobile/                 # React Native移动应用
│   ├── src/
│   │   ├── components/
│   │   ├── screens/
│   │   ├── navigation/
│   │   └── services/
├── ai-services/            # Python AI服务
│   ├── services/
│   │   ├── video_processing/
│   │   ├── speech/
│   │   ├── text_generation/
│   │   └── model_training/
│   └── models/             # 模型文件
├── smart-contracts/        # 智能合约
│   ├── contracts/
│   └── scripts/
└── docs/                   # 文档
```

## 核心特性

### 🎬 AI视频创作
- 智能脚本生成
- 自动视频剪辑
- 语音合成与配音
- 自动字幕生成
- 智能封面设计

### 🎨 个性化模型
- LoRA风格适配器训练
- 个人IP形象生成
- 风格包市场交易
- 模型授权与分润

### 📊 透明推荐
- 可调节推荐算法
- 实时收益预估
- 推荐因子可视化
- A/B测试支持

### 💰 数据资产化
- 视频NFT化
- 模型资产交易
- 智能合约分润
- 跨平台授权

### 🔒 隐私保护
- 联邦学习支持
- 差分隐私保护
- 数据离场权
- 敏感信息保护

## 开发指南

### 后端开发
```bash
cd backend
npm install
npm run start:dev
```

### 前端开发
```bash
cd frontend
npm install
npm start
```

### AI服务开发
```bash
cd ai-services
pip install -r requirements.txt
python -m uvicorn main:app --reload
```

### 移动应用开发
```bash
cd mobile
npm install
npx react-native run-android  # Android
npx react-native run-ios      # iOS
```

## API文档

启动后端服务后，访问 http://localhost:3000/api 查看完整的API文档。

## 贡献指南

1. Fork项目
2. 创建功能分支
3. 提交代码
4. 创建Pull Request

## 许可证

MIT License - 详见 LICENSE 文件

## 联系我们

- 官网: [待定]
- 邮箱: [待定]
- Discord: [待定]