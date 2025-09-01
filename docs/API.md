# AI Video Platform API 文档

## 概述

AI视频平台提供完整的RESTful API，支持视频创作、模型训练、市场交易、推荐系统等核心功能。

## 基础信息

- **Base URL**: `https://api.aivideoplatform.com/api/v1`
- **认证方式**: Bearer Token (JWT)
- **数据格式**: JSON
- **字符编码**: UTF-8

## 认证

### 获取访问令牌

```http
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

响应：
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user_123",
      "email": "user@example.com",
      "username": "cool_creator",
      "displayName": "酷炫创作者"
    },
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "token_type": "Bearer",
    "expires_in": 604800
  }
}
```

### 使用访问令牌

在请求头中包含访问令牌：

```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

## 核心API

### 1. 用户管理

#### 注册用户
```http
POST /auth/register
```

#### 获取用户信息
```http
GET /users/{username}
```

#### 更新用户资料
```http
PATCH /users/profile
```

#### 关注/取消关注
```http
POST /users/follow/{userId}
DELETE /users/follow/{userId}
```

### 2. 视频管理

#### 上传视频
```http
POST /videos/upload
Content-Type: multipart/form-data
```

#### 获取视频列表
```http
GET /videos?page=1&limit=20&tags=AI,教育
```

#### 获取视频详情
```http
GET /videos/{videoId}
```

#### 点赞/取消点赞
```http
POST /videos/{videoId}/like
DELETE /videos/{videoId}/like
```

#### 添加评论
```http
POST /videos/{videoId}/comments
```

### 3. AI模型管理

#### 创建模型
```http
POST /models
```

#### 训练个人模型
```http
POST /models/train-personal
```

#### 调用模型
```http
POST /models/{modelId}/call
```

#### 获取模型列表
```http
GET /models?type=LORA&page=1&limit=20
```

### 4. 市场交易

#### 获取市场商品
```http
GET /marketplace/items?type=video&category=教育
```

#### 购买许可证
```http
POST /marketplace/purchase
```

#### 获取我的许可证
```http
GET /marketplace/licenses
```

#### 获取收益报告
```http
GET /marketplace/revenue/report?startDate=2024-01-01&endDate=2024-01-31
```

### 5. 推荐系统

#### 获取个性化推荐
```http
POST /recommendations/personalized
```

#### 获取相关视频
```http
GET /recommendations/video/{videoId}
```

#### 获取趋势推荐
```http
GET /recommendations/trending?timeframe=24h
```

## AI服务API

AI服务运行在独立的服务器上，提供机器学习相关功能。

- **Base URL**: `https://ai.aivideoplatform.com`
- **认证方式**: API Key (Header: `X-API-Key`)

### 1. 文本生成

#### 生成视频脚本
```http
POST /text/generate-script
X-API-Key: your-api-key

{
  "topic": "AI如何改变视频创作",
  "style": "educational",
  "duration": 180,
  "language": "zh-CN"
}
```

#### 生成标题
```http
POST /text/generate-title
```

#### 生成描述
```http
POST /text/generate-description
```

### 2. 语音合成

#### 文本转语音
```http
POST /speech/synthesize
```

#### 声音克隆
```http
POST /speech/clone-voice
```

### 3. 视频处理

#### 处理视频
```http
POST /video/process
```

#### 自动剪辑
```http
POST /video/auto-edit
```

#### 添加字幕
```http
POST /video/add-subtitles
```

#### 生成缩略图
```http
POST /video/generate-thumbnail
```

### 4. 模型训练

#### 训练LoRA模型
```http
POST /models/train-lora
```

#### 获取训练状态
```http
GET /models/training-status/{taskId}
```

#### 模型推理
```http
POST /models/inference
```

## 响应格式

所有API响应都遵循统一格式：

### 成功响应
```json
{
  "success": true,
  "data": {
    // 响应数据
  },
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 错误响应
```json
{
  "success": false,
  "statusCode": 400,
  "message": "错误描述",
  "timestamp": "2024-01-01T12:00:00.000Z",
  "path": "/api/v1/videos"
}
```

### 分页响应
```json
{
  "success": true,
  "data": {
    "data": [
      // 数据项
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 100,
      "totalPages": 5,
      "hasNext": true,
      "hasPrev": false
    }
  }
}
```

## 状态码

- `200` - 成功
- `201` - 创建成功
- `400` - 请求错误
- `401` - 未授权
- `403` - 禁止访问
- `404` - 资源不存在
- `409` - 冲突（如重复数据）
- `422` - 验证错误
- `429` - 请求过于频繁
- `500` - 服务器内部错误

## 限流

API采用令牌桶算法进行限流：

- **默认限制**: 每15分钟100个请求
- **认证用户**: 每15分钟500个请求
- **VIP用户**: 每15分钟2000个请求

超出限制时返回 `429` 状态码。

## 错误处理

### 常见错误码

- `AUTH_001` - Token无效或已过期
- `AUTH_002` - 权限不足
- `VIDEO_001` - 视频不存在
- `VIDEO_002` - 视频格式不支持
- `MODEL_001` - 模型不存在
- `MODEL_002` - 模型训练失败
- `PAYMENT_001` - 支付失败
- `PAYMENT_002` - 余额不足

### 错误处理建议

1. **网络错误**: 实现重试机制，建议指数退避
2. **认证错误**: 引导用户重新登录
3. **业务错误**: 向用户展示友好的错误信息
4. **服务器错误**: 记录错误日志，提示用户稍后重试

## SDK 和示例

### JavaScript/TypeScript
```javascript
import { AIVideoPlatformAPI } from '@ai-video-platform/sdk';

const client = new AIVideoPlatformAPI({
  apiUrl: 'https://api.aivideoplatform.com/api/v1',
  apiKey: 'your-api-key',
});

// 获取视频列表
const videos = await client.videos.getVideos({ page: 1, limit: 20 });

// 上传视频
const video = await client.videos.upload(file, {
  title: '我的第一个AI视频',
  tags: ['AI', '教程'],
});
```

### Python
```python
from ai_video_platform import Client

client = Client(
    api_url='https://api.aivideoplatform.com/api/v1',
    api_key='your-api-key'
)

# 获取视频列表
videos = client.videos.get_videos(page=1, limit=20)

# 生成视频脚本
script = client.ai.generate_script(
    topic='AI视频创作教程',
    style='educational',
    duration=180
)
```

## Webhook

平台支持Webhook，可以在特定事件发生时通知你的应用。

### 配置Webhook
```http
POST /webhooks
{
  "url": "https://your-app.com/webhook",
  "events": ["video.published", "model.trained", "payment.completed"],
  "secret": "your-webhook-secret"
}
```

### 事件类型

- `video.published` - 视频发布
- `video.liked` - 视频被点赞
- `model.trained` - 模型训练完成
- `payment.completed` - 支付完成
- `license.purchased` - 许可证购买
- `user.registered` - 用户注册

### Webhook 载荷示例
```json
{
  "event": "video.published",
  "timestamp": "2024-01-01T12:00:00.000Z",
  "data": {
    "video": {
      "id": "video_123",
      "title": "AI创作教程",
      "creator": {
        "id": "user_456",
        "username": "creator"
      }
    }
  }
}
```

## 开发者工具

### API Explorer
访问 `https://api.aivideoplatform.com/api` 查看交互式API文档。

### 测试环境
- **测试API**: `https://api-test.aivideoplatform.com/api/v1`
- **测试密钥**: 可在开发者控制台获取

### 监控和调试
- **API状态页**: `https://status.aivideoplatform.com`
- **性能监控**: 集成在开发者控制台中

## 更新日志

### v1.0.0 (2024-01-01)
- 🎉 初始版本发布
- ✨ 核心功能完整实现
- 🔒 安全性增强
- 📊 分析功能上线

## 支持

如有问题，请联系：
- 📧 邮箱: api-support@aivideoplatform.com
- 💬 Discord: https://discord.gg/aivideoplatform
- 📖 文档: https://docs.aivideoplatform.com