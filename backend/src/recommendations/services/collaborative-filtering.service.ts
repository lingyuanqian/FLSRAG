import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class CollaborativeFilteringService {
  private readonly logger = new Logger(CollaborativeFilteringService.name);

  constructor(private prisma: PrismaService) {}

  async getUserBasedRecommendations(userId: string, limit: number = 20) {
    try {
      // Find users with similar viewing patterns
      const similarUsers = await this.findSimilarUsers(userId, 10);
      
      if (similarUsers.length === 0) {
        return [];
      }

      // Get videos liked by similar users
      const recommendations = await this.prisma.like.findMany({
        where: {
          userId: {
            in: similarUsers.map(u => u.id),
          },
          video: {
            status: 'PUBLISHED',
            visibility: 'PUBLIC',
          },
        },
        include: {
          video: {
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
          },
        },
        take: limit * 2,
        orderBy: {
          createdAt: 'desc',
        },
      });

      // Remove duplicates and videos already seen by user
      const userLikedVideos = await this.getUserLikedVideos(userId);
      const userLikedVideoIds = new Set(userLikedVideos.map(v => v.id));

      const uniqueRecommendations = recommendations
        .filter(rec => !userLikedVideoIds.has(rec.video.id))
        .reduce((acc, rec) => {
          if (!acc.find(r => r.video.id === rec.video.id)) {
            acc.push(rec);
          }
          return acc;
        }, [])
        .slice(0, limit);

      return uniqueRecommendations.map(rec => rec.video);
    } catch (error) {
      this.logger.error(`协同过滤推荐失败 for user ${userId}:`, error);
      return [];
    }
  }

  async getItemBasedRecommendations(videoId: string, limit: number = 10) {
    try {
      // Find users who liked this video
      const usersWhoLiked = await this.prisma.like.findMany({
        where: { videoId },
        select: { userId: true },
      });

      if (usersWhoLiked.length === 0) {
        return [];
      }

      // Find other videos liked by these users
      const otherLikedVideos = await this.prisma.like.findMany({
        where: {
          userId: {
            in: usersWhoLiked.map(u => u.userId),
          },
          videoId: {
            not: videoId,
          },
          video: {
            status: 'PUBLISHED',
            visibility: 'PUBLIC',
          },
        },
        include: {
          video: {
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
          },
        },
      });

      // Count occurrences and calculate scores
      const videoScores = new Map();
      
      otherLikedVideos.forEach(like => {
        const video = like.video;
        const currentScore = videoScores.get(video.id) || { video, count: 0 };
        currentScore.count++;
        videoScores.set(video.id, currentScore);
      });

      // Sort by count and return top recommendations
      return Array.from(videoScores.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, limit)
        .map(item => ({
          ...item.video,
          collaborativeScore: item.count / usersWhoLiked.length,
        }));

    } catch (error) {
      this.logger.error(`基于物品的协同过滤失败 for video ${videoId}:`, error);
      return [];
    }
  }

  private async findSimilarUsers(userId: string, limit: number) {
    // Get user's liked videos
    const userLikes = await this.getUserLikedVideos(userId);
    const userLikedVideoIds = new Set(userLikes.map(v => v.id));

    if (userLikedVideoIds.size === 0) {
      return [];
    }

    // Find users who liked similar videos
    const otherUserLikes = await this.prisma.like.findMany({
      where: {
        videoId: {
          in: Array.from(userLikedVideoIds),
        },
        userId: {
          not: userId,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
          },
        },
      },
    });

    // Calculate similarity scores
    const userSimilarity = new Map();
    
    otherUserLikes.forEach(like => {
      const otherUserId = like.userId;
      const current = userSimilarity.get(otherUserId) || { user: like.user, commonLikes: 0 };
      current.commonLikes++;
      userSimilarity.set(otherUserId, current);
    });

    // Get full like counts for similarity calculation
    const similarUsersWithScores = await Promise.all(
      Array.from(userSimilarity.entries()).map(async ([otherUserId, data]) => {
        const otherUserLikes = await this.getUserLikedVideos(otherUserId);
        const otherUserLikedVideoIds = new Set(otherUserLikes.map(v => v.id));

        // Calculate Jaccard similarity
        const intersection = Array.from(userLikedVideoIds).filter(id => 
          otherUserLikedVideoIds.has(id)
        ).length;
        const union = userLikedVideoIds.size + otherUserLikedVideoIds.size - intersection;
        const similarity = union > 0 ? intersection / union : 0;

        return {
          ...data.user,
          similarity,
          commonLikes: data.commonLikes,
        };
      })
    );

    return similarUsersWithScores
      .filter(user => user.similarity > 0.1) // Minimum similarity threshold
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit);
  }

  private async getUserLikedVideos(userId: string) {
    const likes = await this.prisma.like.findMany({
      where: { userId },
      include: {
        video: {
          select: {
            id: true,
            title: true,
            categories: true,
            tags: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 1000, // Limit to recent 1000 likes
    });

    return likes.map(like => like.video);
  }

  async calculateUserSimilarity(userId1: string, userId2: string): Promise<number> {
    const [user1Likes, user2Likes] = await Promise.all([
      this.getUserLikedVideos(userId1),
      this.getUserLikedVideos(userId2),
    ]);

    const user1VideoIds = new Set(user1Likes.map(v => v.id));
    const user2VideoIds = new Set(user2Likes.map(v => v.id));

    // Calculate Jaccard similarity
    const intersection = Array.from(user1VideoIds).filter(id => 
      user2VideoIds.has(id)
    ).length;
    const union = user1VideoIds.size + user2VideoIds.size - intersection;

    return union > 0 ? intersection / union : 0;
  }

  async getCollaborativeMatrix(userIds: string[], videoIds: string[]) {
    // Create user-item interaction matrix
    const likes = await this.prisma.like.findMany({
      where: {
        userId: { in: userIds },
        videoId: { in: videoIds },
      },
      select: {
        userId: true,
        videoId: true,
      },
    });

    // Build matrix
    const matrix = {};
    userIds.forEach(userId => {
      matrix[userId] = {};
      videoIds.forEach(videoId => {
        matrix[userId][videoId] = 0;
      });
    });

    likes.forEach(like => {
      matrix[like.userId][like.videoId] = 1;
    });

    return matrix;
  }
}