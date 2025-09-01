import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 开始数据库种子数据初始化...');

  // 创建测试用户
  const hashedPassword = await bcrypt.hash('password123', 10);
  
  const users = await Promise.all([
    prisma.user.upsert({
      where: { email: 'creator@example.com' },
      update: {},
      create: {
        email: 'creator@example.com',
        username: 'ai_creator',
        displayName: 'AI创作者',
        passwordHash: hashedPassword,
        emailVerified: true,
        bio: '专业AI视频创作者，擅长科技类内容',
        reputationScore: 95.5,
        creditBalance: 1000.0,
      },
    }),
    prisma.user.upsert({
      where: { email: 'viewer@example.com' },
      update: {},
      create: {
        email: 'viewer@example.com',
        username: 'video_lover',
        displayName: '视频爱好者',
        passwordHash: hashedPassword,
        emailVerified: true,
        bio: '喜欢观看和分享有趣的视频内容',
        reputationScore: 78.2,
        creditBalance: 500.0,
      },
    }),
    prisma.user.upsert({
      where: { email: 'admin@example.com' },
      update: {},
      create: {
        email: 'admin@example.com',
        username: 'platform_admin',
        displayName: '平台管理员',
        passwordHash: hashedPassword,
        emailVerified: true,
        bio: '平台管理员账户',
        reputationScore: 100.0,
        creditBalance: 10000.0,
      },
    }),
  ]);

  console.log('✅ 用户数据创建完成');

  // 创建示例视频
  const videos = await Promise.all([
    prisma.video.create({
      data: {
        title: 'AI如何改变视频创作',
        description: '探讨人工智能在视频创作领域的革命性影响',
        videoUrl: 'https://example.com/videos/ai-video-creation.mp4',
        thumbnail: 'https://example.com/thumbnails/ai-video-creation.jpg',
        duration: 180,
        fileSize: 52428800, // 50MB
        resolution: '1920x1080',
        format: 'mp4',
        contentHash: 'hash_ai_video_creation_001',
        transcript: '大家好，今天我们来聊聊AI如何改变视频创作...',
        tags: ['AI', '视频创作', '科技'],
        categories: ['教育', '科技'],
        licenseType: 'DERIVATIVE_WORKS',
        commercialUse: true,
        derivativeWorks: true,
        price: 99.99,
        viewCount: 1250,
        likeCount: 89,
        commentCount: 23,
        shareCount: 45,
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        creatorId: users[0].id,
        publishedAt: new Date(),
      },
    }),
    prisma.video.create({
      data: {
        title: '5分钟学会短视频拍摄技巧',
        description: '从零开始，教你掌握短视频拍摄的核心技巧',
        videoUrl: 'https://example.com/videos/video-tips.mp4',
        thumbnail: 'https://example.com/thumbnails/video-tips.jpg',
        duration: 300,
        fileSize: 75497472, // 72MB
        resolution: '1920x1080',
        format: 'mp4',
        contentHash: 'hash_video_tips_001',
        transcript: '今天分享几个实用的短视频拍摄技巧...',
        tags: ['拍摄技巧', '教程', '短视频'],
        categories: ['教育', '技能'],
        licenseType: 'PERSONAL_USE',
        commercialUse: false,
        derivativeWorks: true,
        price: 29.99,
        viewCount: 3420,
        likeCount: 234,
        commentCount: 67,
        shareCount: 123,
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        creatorId: users[0].id,
        publishedAt: new Date(),
      },
    }),
  ]);

  console.log('✅ 视频数据创建完成');

  // 创建AI模型
  const models = await Promise.all([
    prisma.aIModel.create({
      data: {
        name: '科技风格LoRA',
        description: '专门用于科技类视频的风格适配器',
        type: 'LORA',
        version: '1.2.0',
        modelUrl: 'https://example.com/models/tech-style-lora.safetensors',
        configUrl: 'https://example.com/models/tech-style-config.json',
        baseModel: 'stable-video-diffusion-v1',
        trainingSteps: 5000,
        trainingLoss: 0.0234,
        licenseType: 'COMMERCIAL_USE',
        price: 0.05, // 每次调用5分钱
        subscriptionPrice: 19.99, // 月订阅
        downloadCount: 156,
        callCount: 2340,
        totalRevenue: 234.50,
        rating: 4.7,
        ratingCount: 23,
        status: 'READY',
        visibility: 'PUBLIC',
        creatorId: users[0].id,
      },
    }),
    prisma.aIModel.create({
      data: {
        name: '温暖人声包',
        description: '适合教育和解说类视频的温暖人声模型',
        type: 'VOICE_CLONE',
        version: '1.0.0',
        modelUrl: 'https://example.com/models/warm-voice.onnx',
        configUrl: 'https://example.com/models/warm-voice-config.json',
        baseModel: 'xtts-v2',
        trainingSteps: 3000,
        trainingLoss: 0.0456,
        licenseType: 'COMMERCIAL_USE',
        price: 0.02, // 每次调用2分钱
        subscriptionPrice: 9.99,
        downloadCount: 89,
        callCount: 1230,
        totalRevenue: 89.60,
        rating: 4.5,
        ratingCount: 12,
        status: 'READY',
        visibility: 'PUBLIC',
        creatorId: users[0].id,
      },
    }),
  ]);

  console.log('✅ AI模型数据创建完成');

  // 创建许可证
  const licenses = await Promise.all([
    prisma.license.create({
      data: {
        type: 'COMMERCIAL_USE',
        commercialUse: true,
        derivativeWorks: true,
        attribution: true,
        price: 199.99,
        royaltyRate: 0.15, // 15%分成
        status: 'ACTIVE',
        licensorId: users[0].id,
        videoId: videos[0].id,
      },
    }),
    prisma.license.create({
      data: {
        type: 'PERSONAL_USE',
        commercialUse: false,
        derivativeWorks: true,
        attribution: true,
        price: 9.99,
        status: 'ACTIVE',
        licensorId: users[0].id,
        modelId: models[0].id,
      },
    }),
  ]);

  console.log('✅ 许可证数据创建完成');

  // 创建交易记录
  const transactions = await Promise.all([
    prisma.transaction.create({
      data: {
        type: 'LICENSE_PURCHASE',
        amount: 199.99,
        currency: 'USD',
        paymentMethod: 'stripe',
        paymentId: 'pi_1234567890',
        description: '购买视频商业使用许可',
        platformFee: 29.99,
        creatorShare: 170.00,
        status: 'COMPLETED',
        userId: users[1].id,
        licenseId: licenses[0].id,
        processedAt: new Date(),
      },
    }),
    prisma.transaction.create({
      data: {
        type: 'MODEL_CALL',
        amount: 0.05,
        currency: 'USD',
        paymentMethod: 'credits',
        description: '调用科技风格LoRA模型',
        platformFee: 0.01,
        creatorShare: 0.04,
        status: 'COMPLETED',
        userId: users[1].id,
        modelId: models[0].id,
        processedAt: new Date(),
      },
    }),
  ]);

  console.log('✅ 交易数据创建完成');

  // 创建关注关系
  await prisma.follow.create({
    data: {
      followerId: users[1].id,
      followingId: users[0].id,
    },
  });

  // 创建点赞
  await prisma.like.create({
    data: {
      userId: users[1].id,
      videoId: videos[0].id,
    },
  });

  // 创建评论
  await prisma.comment.create({
    data: {
      content: '这个视频太棒了！AI创作的未来真的很exciting！',
      userId: users[1].id,
      videoId: videos[0].id,
    },
  });

  // 创建收益记录
  await Promise.all([
    prisma.earning.create({
      data: {
        type: 'VIDEO_VIEW',
        amount: 12.50,
        currency: 'USD',
        sourceId: videos[0].id,
        sourceType: 'video',
        description: '视频观看收益',
        userId: users[0].id,
        videoId: videos[0].id,
        paidAt: new Date(),
      },
    }),
    prisma.earning.create({
      data: {
        type: 'MODEL_CALL',
        amount: 23.40,
        currency: 'USD',
        sourceId: models[0].id,
        sourceType: 'model',
        description: '模型调用收益',
        userId: users[0].id,
        paidAt: new Date(),
      },
    }),
  ]);

  // 创建分析数据
  await prisma.analytics.create({
    data: {
      entityType: 'video',
      entityId: videos[0].id,
      views: 1250,
      uniqueViews: 980,
      watchTime: 189000, // 52.5小时总观看时长
      engagement: 0.234, // 23.4%互动率
      demographics: {
        ageGroups: {
          '18-24': 0.35,
          '25-34': 0.42,
          '35-44': 0.18,
          '45+': 0.05
        },
        gender: {
          'male': 0.62,
          'female': 0.35,
          'other': 0.03
        }
      },
      geoData: {
        countries: {
          'CN': 0.68,
          'US': 0.15,
          'JP': 0.08,
          'KR': 0.05,
          'others': 0.04
        }
      },
      deviceData: {
        mobile: 0.78,
        desktop: 0.18,
        tablet: 0.04
      },
      date: new Date(),
    },
  });

  console.log('✅ 分析数据创建完成');
  console.log('🎉 数据库种子数据初始化完成！');
}

main()
  .catch((e) => {
    console.error('❌ 种子数据初始化失败:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });