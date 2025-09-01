import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class ContentBasedService {
  private readonly logger = new Logger(ContentBasedService.name);

  constructor(private prisma: PrismaService) {}

  async getContentBasedRecommendations(userId: string, limit: number = 20) {
    try {
      // 获取用户的观看历史和偏好
      const userProfile = await this.getUserContentProfile(userId);
      
      // 基于内容相似度推荐
      const recommendations = await this.findSimilarContent(userProfile, limit);
      
      return recommendations;
    } catch (error) {
      this.logger.error(`基于内容的推荐失败 for user ${userId}:`, error);
      return [];
    }
  }

  private async getUserContentProfile(userId: string) {
    const userLikes = await this.prisma.like.findMany({
      where: { userId },
      include: {
        video: {
          select: {
            id: true,
            title: true,
            description: true,
            tags: true,
            categories: true,
            duration: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    // 分析用户偏好
    const categories = {};
    const tags = {};
    const durationPreferences = [];

    userLikes.forEach(like => {
      const video = like.video;
      
      // 统计分类偏好
      video.categories?.forEach(cat => {
        categories[cat] = (categories[cat] || 0) + 1;
      });
      
      // 统计标签偏好
      video.tags?.forEach(tag => {
        tags[tag] = (tags[tag] || 0) + 1;
      });
      
      // 收集时长偏好
      if (video.duration) {
        durationPreferences.push(video.duration);
      }
    });

    // 计算偏好分布
    const topCategories = Object.entries(categories)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([cat]) => cat);

    const topTags = Object.entries(tags)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([tag]) => tag);

    const avgDuration = durationPreferences.length > 0
      ? durationPreferences.reduce((sum, d) => sum + d, 0) / durationPreferences.length
      : 0;

    return {
      userId,
      topCategories,
      topTags,
      avgDuration,
      totalLikes: userLikes.length,
    };
  }

  private async findSimilarContent(userProfile: any, limit: number) {
    const { topCategories, topTags, avgDuration } = userProfile;

    // 构建相似内容查询
    const similarVideos = await this.prisma.video.findMany({
      where: {
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        OR: [
          {
            categories: {
              hasSome: topCategories,
            },
          },
          {
            tags: {
              hasSome: topTags,
            },
          },
        ],
        // 时长偏好过滤
        ...(avgDuration > 0 && {
          duration: {
            gte: avgDuration * 0.5,
            lte: avgDuration * 2,
          },
        }),
      },
      include: {
        creator: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatar: true,
          },
        },
      },
      take: limit * 2, // 获取更多候选，后续过滤
      orderBy: [
        { viewCount: 'desc' },
        { publishedAt: 'desc' },
      ],
    });

    // 计算内容相似度分数
    const scoredVideos = similarVideos.map(video => {
      let score = 0;

      // 分类匹配分数
      const categoryMatches = video.categories?.filter(cat => 
        topCategories.includes(cat)
      ).length || 0;
      score += categoryMatches * 0.3;

      // 标签匹配分数
      const tagMatches = video.tags?.filter(tag => 
        topTags.includes(tag)
      ).length || 0;
      score += tagMatches * 0.2;

      // 时长相似度分数
      if (avgDuration > 0 && video.duration) {
        const durationSimilarity = 1 - Math.abs(video.duration - avgDuration) / Math.max(video.duration, avgDuration);
        score += durationSimilarity * 0.1;
      }

      // 流行度分数
      const popularityScore = Math.min(video.viewCount / 10000, 1);
      score += popularityScore * 0.4;

      return {
        ...video,
        contentScore: score,
      };
    });

    // 排序并返回
    return scoredVideos
      .sort((a, b) => b.contentScore - a.contentScore)
      .slice(0, limit);
  }
}