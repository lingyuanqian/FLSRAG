# 贡献指南

欢迎为AI视频平台贡献代码！我们非常感谢社区的每一份贡献。

## 🌟 贡献方式

### 代码贡献
- 修复Bug
- 添加新功能
- 性能优化
- 代码重构

### 非代码贡献
- 文档改进
- 问题反馈
- 功能建议
- 用户体验改进

## 🚀 快速开始

### 1. 设置开发环境

```bash
# Fork项目到你的GitHub账户
# 克隆你的Fork
git clone https://github.com/your-username/ai-video-platform.git
cd ai-video-platform

# 添加上游仓库
git remote add upstream https://github.com/original-org/ai-video-platform.git

# 安装依赖
make install

# 启动开发环境
make dev
```

### 2. 创建功能分支

```bash
# 同步最新代码
git checkout main
git pull upstream main

# 创建功能分支
git checkout -b feature/your-feature-name
```

### 3. 开发和测试

```bash
# 进行开发...

# 运行测试
make test

# 代码格式化
make format

# 代码检查
make lint
```

### 4. 提交代码

```bash
# 添加文件
git add .

# 提交（遵循提交信息规范）
git commit -m "feat: 添加视频自动剪辑功能"

# 推送到你的Fork
git push origin feature/your-feature-name
```

### 5. 创建Pull Request

1. 在GitHub上创建Pull Request
2. 填写详细的描述
3. 等待代码审查
4. 根据反馈进行修改

## 📝 代码规范

### 提交信息规范

使用[Conventional Commits](https://www.conventionalcommits.org/)规范：

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

#### 类型说明
- `feat`: 新功能
- `fix`: 修复Bug
- `docs`: 文档更新
- `style`: 代码格式化
- `refactor`: 代码重构
- `perf`: 性能优化
- `test`: 测试相关
- `chore`: 构建工具、依赖更新等

#### 示例
```
feat(video): 添加自动剪辑功能

实现基于AI的视频自动剪辑，包括：
- 场景检测和分割
- 高光时刻识别
- 智能转场效果

Closes #123
```

### 代码风格

#### TypeScript/JavaScript
- 使用ESLint和Prettier
- 遵循Airbnb代码规范
- 使用TypeScript严格模式
- 组件使用函数式写法（React）

```typescript
// ✅ 好的示例
interface VideoProps {
  video: Video;
  onPlay: (videoId: string) => void;
}

const VideoCard: React.FC<VideoProps> = ({ video, onPlay }) => {
  const handlePlay = useCallback(() => {
    onPlay(video.id);
  }, [video.id, onPlay]);

  return (
    <Card>
      <CardContent>
        <Typography variant="h6">{video.title}</Typography>
        <Button onClick={handlePlay}>播放</Button>
      </CardContent>
    </Card>
  );
};
```

#### Python
- 使用Black格式化
- 遵循PEP 8规范
- 使用类型提示
- 编写文档字符串

```python
# ✅ 好的示例
from typing import List, Optional, Dict, Any

async def process_video(
    video_url: str,
    tasks: List[str],
    options: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    处理视频文件
    
    Args:
        video_url: 视频文件URL
        tasks: 处理任务列表
        options: 可选参数
        
    Returns:
        处理结果字典
        
    Raises:
        ValueError: 当视频URL无效时
        ProcessingError: 当处理失败时
    """
    if not video_url:
        raise ValueError("视频URL不能为空")
    
    # 处理逻辑...
    return {"success": True, "data": result}
```

#### Solidity
- 使用最新的Solidity版本
- 遵循官方风格指南
- 添加详细注释
- 实现安全检查

```solidity
// ✅ 好的示例
/**
 * @title DataNFT
 * @dev 数据资产NFT合约
 */
contract DataNFT is ERC721, Ownable, ReentrancyGuard {
    using Counters for Counters.Counter;

    /// @dev 代币ID计数器
    Counters.Counter private _tokenIdCounter;

    /**
     * @dev 铸造数据资产NFT
     * @param to 接收者地址
     * @param contentHash 内容哈希
     * @return tokenId 新铸造的代币ID
     */
    function mintDataAsset(
        address to,
        string memory contentHash
    ) public onlyOwner returns (uint256) {
        require(to != address(0), "Invalid recipient");
        require(bytes(contentHash).length > 0, "Content hash required");
        
        // 实现逻辑...
    }
}
```

## 🧪 测试指南

### 1. 单元测试

```bash
# 后端测试
cd backend
npm run test

# AI服务测试
cd ai-services
pytest tests/

# 智能合约测试
cd smart-contracts
npm run test
```

### 2. 集成测试

```bash
# 启动测试环境
docker-compose -f docker-compose.test.yml up -d

# 运行集成测试
npm run test:e2e
```

### 3. 测试覆盖率

我们要求：
- 单元测试覆盖率 ≥ 80%
- 核心功能覆盖率 ≥ 90%
- 关键路径覆盖率 = 100%

### 4. 测试最佳实践

```typescript
// ✅ 好的测试示例
describe('VideoService', () => {
  let service: VideoService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [VideoService, PrismaService],
    }).compile();

    service = module.get<VideoService>(VideoService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  describe('createVideo', () => {
    it('应该成功创建视频', async () => {
      // Arrange
      const createVideoDto = {
        title: '测试视频',
        videoUrl: 'https://example.com/video.mp4',
        duration: 120,
        fileSize: 1024000,
      };
      const userId = 'user_123';

      // Act
      const result = await service.create(createVideoDto, userId);

      // Assert
      expect(result).toBeDefined();
      expect(result.title).toBe(createVideoDto.title);
      expect(result.creatorId).toBe(userId);
    });

    it('应该拒绝重复内容', async () => {
      // 测试重复内容检测...
    });
  });
});
```

## 📋 Pull Request 检查清单

提交PR前请确保：

### 代码质量
- [ ] 代码遵循项目规范
- [ ] 所有测试通过
- [ ] 测试覆盖率达标
- [ ] 无ESLint/类型错误
- [ ] 代码已格式化

### 功能完整性
- [ ] 功能按预期工作
- [ ] 边界情况已处理
- [ ] 错误处理完善
- [ ] 性能影响可接受

### 文档
- [ ] API文档已更新
- [ ] 代码注释充分
- [ ] README已更新（如需要）
- [ ] 变更日志已更新

### 安全性
- [ ] 输入验证完善
- [ ] 权限检查正确
- [ ] 敏感信息已保护
- [ ] SQL注入防护

## 🎯 开发指南

### 1. 项目架构

```
ai-video-platform/
├── backend/           # NestJS后端API
├── frontend/          # React Web前端
├── mobile/           # React Native移动端
├── ai-services/      # Python AI服务
├── smart-contracts/  # Solidity智能合约
├── kubernetes/       # K8s部署配置
└── docs/            # 项目文档
```

### 2. 技术栈

#### 后端
- **框架**: NestJS + TypeScript
- **数据库**: PostgreSQL + Prisma ORM
- **缓存**: Redis
- **队列**: Bull (Redis)
- **认证**: JWT + Passport

#### 前端
- **Web**: React + TypeScript + Material-UI
- **移动端**: React Native + Expo
- **状态管理**: Redux Toolkit / Zustand
- **网络**: React Query + Axios

#### AI服务
- **框架**: FastAPI + Python
- **ML库**: PyTorch + Transformers + Diffusers
- **视频处理**: OpenCV + MoviePy + FFmpeg
- **语音处理**: Whisper + TTS

#### 区块链
- **智能合约**: Solidity + Hardhat
- **网络**: Ethereum + Polygon
- **钱包集成**: RainbowKit + Wagmi

### 3. 开发流程

1. **需求分析**: 在Issue中讨论功能需求
2. **技术设计**: 编写技术设计文档
3. **开发实现**: 按照规范开发功能
4. **自测验证**: 本地测试功能完整性
5. **代码审查**: 提交PR等待审查
6. **集成测试**: 在测试环境验证
7. **部署上线**: 合并到主分支部署

### 4. 代码审查

#### 审查要点
- 代码逻辑正确性
- 性能影响评估
- 安全性检查
- 可维护性评估
- 测试覆盖度

#### 审查流程
1. 自动化检查（CI/CD）
2. 同行代码审查
3. 技术负责人审查
4. 安全审查（如涉及敏感功能）

## 🏆 贡献者奖励

### 贡献积分系统
- **Bug修复**: 10-50积分
- **新功能**: 50-200积分
- **文档改进**: 5-20积分
- **测试增强**: 10-30积分

### 奖励机制
- **月度贡献者**: 获得平台代币奖励
- **年度贡献者**: 获得NFT纪念品
- **核心贡献者**: 邀请加入核心团队

### 贡献者权益
- 优先体验新功能
- 参与产品规划讨论
- 获得技术分享机会
- 推荐信和证书

## 📞 联系我们

### 开发团队
- **技术负责人**: tech-lead@aivideoplatform.com
- **产品经理**: product@aivideoplatform.com
- **设计负责人**: design@aivideoplatform.com

### 社区
- **Discord**: https://discord.gg/aivideoplatform
- **Telegram**: https://t.me/aivideoplatform
- **微信群**: 扫描官网二维码

### 反馈渠道
- **GitHub Issues**: 技术问题和功能建议
- **GitHub Discussions**: 一般讨论和问答
- **邮件**: contribute@aivideoplatform.com

## 📄 许可证

本项目采用MIT许可证。贡献代码即表示同意将你的贡献以相同许可证发布。

感谢你对AI视频平台的贡献！🎉