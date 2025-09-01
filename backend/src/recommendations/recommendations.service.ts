import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../common/prisma/prisma.service';
import { RecommendationEngineService } from './services/recommendation-engine.service';
import { VectorSearchService } from './services/vector-search.service';

export interface RecommendationConfig {
  mode: 'growth' | 'stable' | 'discovery' | 'friends';
  weights: {
    popularity: number;
    similarity: number;
    social: number;
    freshness: number;
    diversity: number;
  };
  filters: {
    excludeViewed?: boolean;
    minDuration?: number;
    maxDuration?: number;
    categories?: string[];
    languages?: string[];
  };
}

@Injectable()
export class RecommendationsService {
  private readonly logger = new Logger(RecommendationsService.name);

  constructor(
    private prisma: PrismaService,
    private recommendationEngine: RecommendationEngineService,
    private vectorSearch: VectorSearchService,
  ) {}

  async getPersonalizedRecommendations(
    userId: string,
    config: RecommendationConfig,
    limit: number = 20
  ) {
    this.logger.log(`为用户 ${userId} 生成个性化推荐，模式: ${config.mode}`);

    try {
      // Get user profile and history
      const userProfile = await this.getUserProfile(userId);
      
      // Get recommendations based on mode
      const recommendations = await this.recommendationEngine.generateRecommendations(
        userProfile,
        config,
        limit
      );

      // Add explanation for each recommendation
      const explainedRecommendations = recommendations.map(rec => ({
        ...rec,
        explanation: this.generateExplanation(rec, config),
      }));

      return {
        recommendations: explainedRecommendations,
        config,
        userProfile: {
          id: userProfile.id,
          preferences: userProfile.preferences,
          interactionHistory: {
            totalViews: userProfile.viewHistory.length,
            topCategories: userProfile.topCategories,
            avgWatchTime: userProfile.avgWatchTime,
          },
        },
      };
    } catch (error) {
      this.logger.error(`推荐生成失败 for user ${userId}:`, error);
      
      // Fallback to popular videos
      return this.getFallbackRecommendations(limit);
    }
  }

  async getVideoRecommendations(videoId: string, limit: number = 10) {
    try {
      // Get similar videos using vector search
      const similarVideos = await this.vectorSearch.findSimilarVideos(videoId, limit * 2);
      
      // Filter and rank results
      const recommendations = await this.filterAndRankSimilarVideos(
        similarVideos,
        videoId,
        limit
      );

      return {
        recommendations,
        source: videoId,
      };
    } catch (error) {
      this.logger.error(`相关视频推荐失败 for video ${videoId}:`, error);
      return this.getFallbackVideoRecommendations(videoId, limit);
    }
  }

  async getTrendingRecommendations(
    userId?: string,
    timeframe: '1h' | '6h' | '24h' | '7d' = '24h',
    limit: number = 20
  ) {
    const timeframeHours = {
      '1h': 1,
      '6h': 6,
      '24h': 24,
      '7d': 168,
    };

    const since = new Date(Date.now() - timeframeHours[timeframe] * 60 * 60 * 1000);

    // Get trending videos based on engagement velocity
    const trendingVideos = await this.prisma.$queryRaw`
      SELECT v.*, u.username, u."displayName", u.avatar,
             COUNT(l.id) as recent_likes,
             COUNT(c.id) as recent_comments,
             (COUNT(l.id) * 2 + COUNT(c.id) * 5) as trend_score
      FROM videos v
      JOIN users u ON v."creatorId" = u.id
      LEFT JOIN likes l ON v.id = l."videoId" AND l."createdAt" > ${since}
      LEFT JOIN comments c ON v.id = c."videoId" AND c."createdAt" > ${since}
      WHERE v.status = 'PUBLISHED' AND v.visibility = 'PUBLIC'
      GROUP BY v.id, u.id
      ORDER BY trend_score DESC, v."publishedAt" DESC
      LIMIT ${limit}
    `;

    return {
      recommendations: trendingVideos,
      timeframe,
      generatedAt: new Date(),
    };
  }

  async updateUserPreferences(userId: string, preferences: {
    recommendationMode?: 'growth' | 'stable' | 'discovery' | 'friends';
    contentTypes?: string[];
    languages?: string[];
    excludeNSFW?: boolean;
    maxDuration?: number;
    customWeights?: {
      popularity?: number;
      similarity?: number;
      social?: number;
      freshness?: number;
      diversity?: number;
    };
  }) {
    const currentUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { preferences: true },
    });

    const updatedPreferences = {
      ...currentUser?.preferences as any,
      recommendations: {
        ...currentUser?.preferences?.recommendations,
        ...preferences,
      },
    };

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        preferences: updatedPreferences,
      },
    });
  }

  async getRecommendationExplanation(userId: string, videoId: string) {
    // Get user's viewing history and preferences
    const userProfile = await this.getUserProfile(userId);
    
    // Get video details
    const video = await this.prisma.video.findUnique({
      where: { id: videoId },
      include: {
        creator: {
          select: {
            id: true,
            username: true,
            displayName: true,
          },
        },
      },
    });

    if (!video) {
      throw new Error('视频不存在');
    }

    // Generate explanation factors
    const factors = [];

    // Check if user follows creator
    const isFollowing = await this.prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: userId,
          followingId: video.creatorId,
        },
      },
    });

    if (isFollowing) {
      factors.push({
        type: 'social',
        weight: 0.8,
        description: `你关注了创作者 @${video.creator.username}`,
      });
    }

    // Check category preferences
    const userCategories = userProfile.topCategories;
    const videoCategories = video.categories;
    const categoryMatch = videoCategories.filter(cat => userCategories.includes(cat));

    if (categoryMatch.length > 0) {
      factors.push({
        type: 'content',
        weight: 0.6,
        description: `与你喜欢的分类匹配: ${categoryMatch.join(', ')}`,
      });
    }

    // Check popularity
    if (video.viewCount > 10000) {
      factors.push({
        type: 'popularity',
        weight: 0.4,
        description: '热门内容，已有超过1万次观看',
      });
    }

    // Check freshness
    const daysSincePublished = video.publishedAt 
      ? (Date.now() - video.publishedAt.getTime()) / (1000 * 60 * 60 * 24)
      : 999;

    if (daysSincePublished < 1) {
      factors.push({
        type: 'freshness',
        weight: 0.5,
        description: '新发布的内容',
      });
    }

    return {
      video: {
        id: video.id,
        title: video.title,
        creator: video.creator,
      },
      factors,
      overallScore: factors.reduce((sum, f) => sum + f.weight, 0),
    };
  }

  private async getUserProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        likes: {
          include: {
            video: {
              select: {
                categories: true,
                tags: true,
                duration: true,
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 100, // Recent 100 likes
        },
        following: {
          include: {
            following: {
              select: {
                id: true,
                username: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new Error('用户不存在');
    }

    // Analyze user preferences
    const likedVideos = user.likes.map(l => l.video);
    const topCategories = this.extractTopCategories(likedVideos);
    const topTags = this.extractTopTags(likedVideos);
    const avgWatchTime = this.calculateAverageWatchTime(likedVideos);

    return {
      id: user.id,
      preferences: user.preferences,
      viewHistory: likedVideos,
      topCategories,
      topTags,
      avgWatchTime,
      following: user.following.map(f => f.following),
    };
  }

  private extractTopCategories(videos: any[]): string[] {
    const categoryCount = {};
    
    videos.forEach(video => {
      video.categories?.forEach(cat => {
        categoryCount[cat] = (categoryCount[cat] || 0) + 1;
      });
    });

    return Object.entries(categoryCount)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([cat]) => cat);
  }

  private extractTopTags(videos: any[]): string[] {
    const tagCount = {};
    
    videos.forEach(video => {
      video.tags?.forEach(tag => {
        tagCount[tag] = (tagCount[tag] || 0) + 1;
      });
    });

    return Object.entries(tagCount)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([tag]) => tag);
  }

  private calculateAverageWatchTime(videos: any[]): number {
    if (videos.length === 0) return 0;
    
    const totalDuration = videos.reduce((sum, video) => sum + (video.duration || 0), 0);
    return totalDuration / videos.length;
  }

  private generateExplanation(recommendation: any, config: RecommendationConfig): string {
    const reasons = [];

    if (config.weights.popularity > 0.5 && recommendation.viewCount > 5000) {
      reasons.push('热门内容');
    }

    if (config.weights.social > 0.5 && recommendation.fromFollowing) {
      reasons.push('来自你关注的创作者');
    }

    if (config.weights.similarity > 0.5) {
      reasons.push('与你的兴趣相似');
    }

    if (config.weights.freshness > 0.5 && recommendation.isRecent) {
      reasons.push('最新发布');
    }

    return reasons.length > 0 ? reasons.join(' • ') : '为你推荐';
  }

  private async getFallbackRecommendations(limit: number) {
    const popularVideos = await this.prisma.video.findMany({
      where: {
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
      },
      take: limit,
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
      orderBy: {
        viewCount: 'desc',
      },
    });

    return {
      recommendations: popularVideos.map(video => ({
        ...video,
        explanation: '热门推荐',
        score: video.viewCount / 10000,
      })),
      config: { mode: 'fallback' },
    };
  }

  private async getFallbackVideoRecommendations(videoId: string, limit: number) {
    const sourceVideo = await this.prisma.video.findUnique({
      where: { id: videoId },
      select: { categories: true, tags: true, creatorId: true },
    });

    if (!sourceVideo) {
      return { recommendations: [] };
    }

    const similarVideos = await this.prisma.video.findMany({
      where: {
        id: { not: videoId },
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        OR: [
          {
            categories: {
              hasSome: sourceVideo.categories,
            },
          },
          {
            tags: {
              hasSome: sourceVideo.tags,
            },
          },
          {
            creatorId: sourceVideo.creatorId,
          },
        ],
      },
      take: limit,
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
      orderBy: {
        viewCount: 'desc',
      },
    });

    return {
      recommendations: similarVideos,
      source: videoId,
    };
  }

  private async filterAndRankSimilarVideos(
    similarVideos: any[],
    sourceVideoId: string,
    limit: number
  ) {
    // Filter out the source video
    const filtered = similarVideos.filter(v => v.id !== sourceVideoId);

    // Get full video details
    const videoDetails = await this.prisma.video.findMany({
      where: {
        id: {
          in: filtered.map(v => v.id),
        },
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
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
    });

    // Rank by similarity score and popularity
    return videoDetails
      .map(video => {
        const similarityData = filtered.find(f => f.id === video.id);
        return {
          ...video,
          similarityScore: similarityData?.score || 0,
          combinedScore: (similarityData?.score || 0) * 0.7 + (video.viewCount / 10000) * 0.3,
        };
      })
      .sort((a, b) => b.combinedScore - a.combinedScore)
      .slice(0, limit);
  }
}