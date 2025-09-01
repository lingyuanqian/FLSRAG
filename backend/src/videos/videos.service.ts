import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { Prisma, VideoStatus, Visibility, LicenseType } from '@prisma/client';

import { PrismaService } from '../common/prisma/prisma.service';
import { CreateVideoDto } from './dto/create-video.dto';
import { UpdateVideoDto } from './dto/update-video.dto';
import { PaginationDto, PaginatedResult } from '../common/dto/pagination.dto';
import { VideoAnalysisService } from './services/video-analysis.service';

@Injectable()
export class VideosService {
  constructor(
    private prisma: PrismaService,
    private videoAnalysisService: VideoAnalysisService,
    @InjectQueue('video-processing') private videoQueue: Queue,
  ) {}

  async create(createVideoDto: CreateVideoDto, creatorId: string) {
    // Generate content hash
    const contentHash = await this.videoAnalysisService.generateContentHash(
      createVideoDto.videoUrl
    );

    // Check for duplicate content
    const existingVideo = await this.prisma.video.findUnique({
      where: { contentHash },
    });

    if (existingVideo) {
      throw new BadRequestException('相同内容的视频已存在');
    }

    const video = await this.prisma.video.create({
      data: {
        ...createVideoDto,
        contentHash,
        creatorId,
        status: VideoStatus.PROCESSING,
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

    // Queue video for processing
    await this.videoQueue.add('process-video', {
      videoId: video.id,
      videoUrl: video.videoUrl,
    });

    return video;
  }

  async findAll(
    pagination: PaginationDto,
    filters?: {
      creatorId?: string;
      status?: VideoStatus;
      visibility?: Visibility;
      tags?: string[];
      categories?: string[];
    }
  ): Promise<PaginatedResult<any>> {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    const where: Prisma.VideoWhereInput = {
      ...(filters?.creatorId && { creatorId: filters.creatorId }),
      ...(filters?.status && { status: filters.status }),
      ...(filters?.visibility && { visibility: filters.visibility }),
      ...(filters?.tags && {
        tags: {
          hasSome: filters.tags,
        },
      }),
      ...(filters?.categories && {
        categories: {
          hasSome: filters.categories,
        },
      }),
    };

    const [videos, total] = await Promise.all([
      this.prisma.video.findMany({
        where,
        skip,
        take: limit,
        include: {
          creator: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatar: true,
              reputationScore: true,
            },
          },
          _count: {
            select: {
              likes: true,
              comments: true,
            },
          },
        },
        orderBy: [
          { publishedAt: 'desc' },
          { createdAt: 'desc' },
        ],
      }),
      this.prisma.video.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: videos,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async findOne(id: string, viewerId?: string) {
    const video = await this.prisma.video.findUnique({
      where: { id },
      include: {
        creator: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatar: true,
            reputationScore: true,
          },
        },
        likes: viewerId ? {
          where: { userId: viewerId },
        } : false,
        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });

    if (!video) {
      throw new NotFoundException('视频不存在');
    }

    // Increment view count (async, don't wait)
    if (viewerId && viewerId !== video.creatorId) {
      this.incrementViewCount(id, viewerId).catch(console.error);
    }

    return {
      ...video,
      isLiked: viewerId ? video.likes.length > 0 : false,
      likes: undefined, // Remove likes array from response
    };
  }

  async update(id: string, updateVideoDto: UpdateVideoDto, userId: string) {
    const video = await this.prisma.video.findUnique({
      where: { id },
      select: { creatorId: true },
    });

    if (!video) {
      throw new NotFoundException('视频不存在');
    }

    if (video.creatorId !== userId) {
      throw new BadRequestException('只能编辑自己的视频');
    }

    return this.prisma.video.update({
      where: { id },
      data: updateVideoDto,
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
  }

  async remove(id: string, userId: string) {
    const video = await this.prisma.video.findUnique({
      where: { id },
      select: { creatorId: true },
    });

    if (!video) {
      throw new NotFoundException('视频不存在');
    }

    if (video.creatorId !== userId) {
      throw new BadRequestException('只能删除自己的视频');
    }

    return this.prisma.video.update({
      where: { id },
      data: { status: VideoStatus.DELETED },
    });
  }

  async likeVideo(videoId: string, userId: string) {
    try {
      const like = await this.prisma.like.create({
        data: { videoId, userId },
      });

      // Update like count
      await this.prisma.video.update({
        where: { id: videoId },
        data: {
          likeCount: {
            increment: 1,
          },
        },
      });

      return like;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new BadRequestException('已经点过赞了');
        }
      }
      throw error;
    }
  }

  async unlikeVideo(videoId: string, userId: string) {
    const like = await this.prisma.like.findUnique({
      where: {
        userId_videoId: { userId, videoId },
      },
    });

    if (!like) {
      throw new BadRequestException('还没有点赞');
    }

    await this.prisma.like.delete({
      where: {
        userId_videoId: { userId, videoId },
      },
    });

    // Update like count
    await this.prisma.video.update({
      where: { id: videoId },
      data: {
        likeCount: {
          decrement: 1,
        },
      },
    });

    return { message: '取消点赞成功' };
  }

  async getComments(videoId: string, pagination: PaginationDto) {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    const [comments, total] = await Promise.all([
      this.prisma.comment.findMany({
        where: { 
          videoId,
          parentId: null, // Only top-level comments
        },
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatar: true,
            },
          },
          replies: {
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  displayName: true,
                  avatar: true,
                },
              },
            },
            orderBy: {
              createdAt: 'asc',
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.comment.count({
        where: { 
          videoId,
          parentId: null,
        },
      }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: comments,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async addComment(videoId: string, userId: string, content: string, parentId?: string) {
    const comment = await this.prisma.comment.create({
      data: {
        content,
        videoId,
        userId,
        parentId,
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatar: true,
          },
        },
      },
    });

    // Update comment count
    await this.prisma.video.update({
      where: { id: videoId },
      data: {
        commentCount: {
          increment: 1,
        },
      },
    });

    return comment;
  }

  async getTrendingVideos(pagination: PaginationDto) {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    // 计算热度分数：观看数 * 0.1 + 点赞数 * 2 + 评论数 * 5 + 分享数 * 3
    const videos = await this.prisma.$queryRaw`
      SELECT v.*, u.username, u."displayName", u.avatar,
             (v."viewCount" * 0.1 + v."likeCount" * 2 + v."commentCount" * 5 + v."shareCount" * 3) as "hotScore"
      FROM videos v
      JOIN users u ON v."creatorId" = u.id
      WHERE v.status = 'PUBLISHED' AND v.visibility = 'PUBLIC'
      ORDER BY "hotScore" DESC, v."publishedAt" DESC
      LIMIT ${limit} OFFSET ${skip}
    `;

    const total = await this.prisma.video.count({
      where: {
        status: VideoStatus.PUBLISHED,
        visibility: Visibility.PUBLIC,
      },
    });

    const totalPages = Math.ceil(total / limit);

    return {
      data: videos,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async searchVideos(query: string, pagination: PaginationDto) {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    const where: Prisma.VideoWhereInput = {
      status: VideoStatus.PUBLISHED,
      visibility: Visibility.PUBLIC,
      OR: [
        { title: { contains: query, mode: 'insensitive' } },
        { description: { contains: query, mode: 'insensitive' } },
        { tags: { has: query } },
        { transcript: { contains: query, mode: 'insensitive' } },
      ],
    };

    const [videos, total] = await Promise.all([
      this.prisma.video.findMany({
        where,
        skip,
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
          _count: {
            select: {
              likes: true,
              comments: true,
            },
          },
        },
        orderBy: [
          { viewCount: 'desc' },
          { publishedAt: 'desc' },
        ],
      }),
      this.prisma.video.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: videos,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  private async incrementViewCount(videoId: string, viewerId: string) {
    // TODO: Implement view deduplication logic
    // For now, just increment the count
    await this.prisma.video.update({
      where: { id: videoId },
      data: {
        viewCount: {
          increment: 1,
        },
      },
    });

    // Record analytics
    await this.recordView(videoId, viewerId);
  }

  private async recordView(videoId: string, viewerId: string) {
    // TODO: Implement detailed analytics recording
    // This would include device info, location, watch time, etc.
    console.log(`Recording view: video=${videoId}, viewer=${viewerId}`);
  }

  async reportVideo(videoId: string, reporterId: string, reason: string, description?: string) {
    return this.prisma.report.create({
      data: {
        reason: reason as any,
        description,
        reporterId,
        videoId,
      },
    });
  }
}