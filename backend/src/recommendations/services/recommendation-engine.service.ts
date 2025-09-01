import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../../common/prisma/prisma.service';
import { VectorSearchService } from './vector-search.service';
import { CollaborativeFilteringService } from './collaborative-filtering.service';
import { ContentBasedService } from './content-based.service';
import { RecommendationConfig } from '../recommendations.service';

@Injectable()
export class RecommendationEngineService {
  private readonly logger = new Logger(RecommendationEngineService.name);

  constructor(
    private prisma: PrismaService,
    private vectorSearch: VectorSearchService,
    private collaborativeFiltering: CollaborativeFilteringService,
    private contentBased: ContentBasedService,
  ) {}

  async generateRecommendations(
    userProfile: any,
    config: RecommendationConfig,
    limit: number
  ) {
    const { mode, weights, filters } = config;

    // Get different types of recommendations
    const [
      popularVideos,
      similarityBasedVideos,
      socialBasedVideos,
      freshVideos,
    ] = await Promise.all([
      this.getPopularVideos(userProfile, limit * 2),
      this.getSimilarityBasedRecommendations(userProfile, limit * 2),
      this.getSocialBasedRecommendations(userProfile, limit * 2),
      this.getFreshRecommendations(userProfile, limit * 2),
    ]);

    // Combine and score recommendations
    const allRecommendations = new Map();

    // Add popular videos
    popularVideos.forEach(video => {
      const score = this.calculatePopularityScore(video) * weights.popularity;
      this.addToRecommendations(allRecommendations, video, 'popularity', score);
    });

    // Add similarity-based videos
    similarityBasedVideos.forEach(video => {
      const score = this.calculateSimilarityScore(video, userProfile) * weights.similarity;
      this.addToRecommendations(allRecommendations, video, 'similarity', score);
    });

    // Add social-based videos
    socialBasedVideos.forEach(video => {
      const score = this.calculateSocialScore(video, userProfile) * weights.social;
      this.addToRecommendations(allRecommendations, video, 'social', score);
    });

    // Add fresh videos
    freshVideos.forEach(video => {
      const score = this.calculateFreshnessScore(video) * weights.freshness;
      this.addToRecommendations(allRecommendations, video, 'freshness', score);
    });

    // Apply diversity and filtering
    let finalRecommendations = Array.from(allRecommendations.values())
      .sort((a, b) => b.totalScore - a.totalScore);

    // Apply filters
    finalRecommendations = this.applyFilters(finalRecommendations, filters, userProfile);

    // Apply diversity
    if (weights.diversity > 0) {
      finalRecommendations = this.applyDiversification(finalRecommendations, weights.diversity);
    }

    return finalRecommendations.slice(0, limit);
  }

  private async getPopularVideos(userProfile: any, limit: number) {
    return this.prisma.video.findMany({
      where: {
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        publishedAt: {
          gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Last 7 days
        },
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
      orderBy: [
        { viewCount: 'desc' },
        { likeCount: 'desc' },
      ],
    });
  }

  private async getSimilarityBasedRecommendations(userProfile: any, limit: number) {
    // Use user's liked videos to find similar content
    const likedVideoIds = userProfile.viewHistory.map(v => v.id);
    
    if (likedVideoIds.length === 0) {
      return [];
    }

    // Get similar videos using vector search
    const similarVideos = await Promise.all(
      likedVideoIds.slice(0, 5).map(videoId => 
        this.vectorSearch.findSimilarVideos(videoId, Math.ceil(limit / 5))
      )
    );

    return similarVideos.flat();
  }

  private async getSocialBasedRecommendations(userProfile: any, limit: number) {
    const followingIds = userProfile.following.map(f => f.id);
    
    if (followingIds.length === 0) {
      return [];
    }

    return this.prisma.video.findMany({
      where: {
        creatorId: {
          in: followingIds,
        },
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
        publishedAt: 'desc',
      },
    });
  }

  private async getFreshRecommendations(userProfile: any, limit: number) {
    return this.prisma.video.findMany({
      where: {
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        publishedAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
        },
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
        publishedAt: 'desc',
      },
    });
  }

  private addToRecommendations(
    recommendations: Map<string, any>,
    video: any,
    source: string,
    score: number
  ) {
    const existing = recommendations.get(video.id);
    
    if (existing) {
      existing.totalScore += score;
      existing.sources.push({ source, score });
    } else {
      recommendations.set(video.id, {
        ...video,
        totalScore: score,
        sources: [{ source, score }],
        fromFollowing: source === 'social',
        isRecent: this.isRecentVideo(video),
      });
    }
  }

  private calculatePopularityScore(video: any): number {
    // Normalize view count to 0-1 scale
    const normalizedViews = Math.min(video.viewCount / 100000, 1);
    const normalizedLikes = Math.min(video.likeCount / 1000, 1);
    const normalizedComments = Math.min(video.commentCount / 100, 1);
    
    return (normalizedViews * 0.5 + normalizedLikes * 0.3 + normalizedComments * 0.2);
  }

  private calculateSimilarityScore(video: any, userProfile: any): number {
    // This would normally use vector similarity
    // For now, use category/tag overlap
    
    const userCategories = new Set(userProfile.topCategories);
    const userTags = new Set(userProfile.topTags);
    
    const categoryOverlap = video.categories?.filter(cat => userCategories.has(cat)).length || 0;
    const tagOverlap = video.tags?.filter(tag => userTags.has(tag)).length || 0;
    
    const categoryScore = categoryOverlap / Math.max(video.categories?.length || 1, userProfile.topCategories.length);
    const tagScore = tagOverlap / Math.max(video.tags?.length || 1, userProfile.topTags.length);
    
    return (categoryScore * 0.6 + tagScore * 0.4);
  }

  private calculateSocialScore(video: any, userProfile: any): number {
    const followingIds = new Set(userProfile.following.map(f => f.id));
    
    if (followingIds.has(video.creatorId)) {
      return 1.0;
    }
    
    // TODO: Calculate second-degree social connections
    return 0;
  }

  private calculateFreshnessScore(video: any): number {
    if (!video.publishedAt) return 0;
    
    const hoursSincePublished = (Date.now() - video.publishedAt.getTime()) / (1000 * 60 * 60);
    
    // Fresher videos get higher scores, decay over 7 days
    return Math.max(0, 1 - (hoursSincePublished / (7 * 24)));
  }

  private isRecentVideo(video: any): boolean {
    if (!video.publishedAt) return false;
    
    const hoursSincePublished = (Date.now() - video.publishedAt.getTime()) / (1000 * 60 * 60);
    return hoursSincePublished < 24;
  }

  private applyFilters(recommendations: any[], filters: any, userProfile: any) {
    return recommendations.filter(rec => {
      // Exclude already viewed
      if (filters.excludeViewed) {
        const viewedIds = new Set(userProfile.viewHistory.map(v => v.id));
        if (viewedIds.has(rec.id)) return false;
      }

      // Duration filters
      if (filters.minDuration && rec.duration < filters.minDuration) return false;
      if (filters.maxDuration && rec.duration > filters.maxDuration) return false;

      // Category filters
      if (filters.categories?.length > 0) {
        const hasCategory = rec.categories?.some(cat => filters.categories.includes(cat));
        if (!hasCategory) return false;
      }

      return true;
    });
  }

  private applyDiversification(recommendations: any[], diversityWeight: number) {
    if (diversityWeight === 0) return recommendations;

    const diversified = [];
    const usedCreators = new Set();
    const usedCategories = new Set();

    for (const rec of recommendations) {
      let diversityBonus = 0;

      // Bonus for new creator
      if (!usedCreators.has(rec.creatorId)) {
        diversityBonus += 0.2;
        usedCreators.add(rec.creatorId);
      }

      // Bonus for new category
      const newCategories = rec.categories?.filter(cat => !usedCategories.has(cat)) || [];
      if (newCategories.length > 0) {
        diversityBonus += 0.1 * newCategories.length;
        newCategories.forEach(cat => usedCategories.add(cat));
      }

      rec.totalScore += diversityBonus * diversityWeight;
      diversified.push(rec);
    }

    return diversified.sort((a, b) => b.totalScore - a.totalScore);
  }
}