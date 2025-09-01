import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { LicenseType, TransactionStatus } from '@prisma/client';

import { PrismaService } from '../common/prisma/prisma.service';
import { PaymentService } from './services/payment.service';
import { LicenseService } from './services/license.service';
import { PaginationDto, PaginatedResult } from '../common/dto/pagination.dto';

@Injectable()
export class MarketplaceService {
  constructor(
    private prisma: PrismaService,
    private paymentService: PaymentService,
    private licenseService: LicenseService,
  ) {}

  async getMarketplaceItems(
    pagination: PaginationDto,
    filters?: {
      type?: 'video' | 'model';
      category?: string;
      priceRange?: { min: number; max: number };
      licenseType?: LicenseType;
    }
  ): Promise<PaginatedResult<any>> {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    if (filters?.type === 'video') {
      return this.getMarketplaceVideos(pagination, filters);
    } else if (filters?.type === 'model') {
      return this.getMarketplaceModels(pagination, filters);
    } else {
      // Return both videos and models
      return this.getMixedMarketplaceItems(pagination, filters);
    }
  }

  private async getMarketplaceVideos(pagination: PaginationDto, filters: any) {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    const where = {
      status: 'PUBLISHED' as any,
      visibility: 'PUBLIC' as any,
      price: { gt: 0 },
      ...(filters?.priceRange && {
        price: {
          gte: filters.priceRange.min,
          lte: filters.priceRange.max,
        },
      }),
      ...(filters?.licenseType && { licenseType: filters.licenseType }),
      ...(filters?.category && {
        categories: {
          has: filters.category,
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
        },
        orderBy: [
          { totalRevenue: 'desc' },
          { viewCount: 'desc' },
        ],
      }),
      this.prisma.video.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: videos.map(video => ({
        ...video,
        itemType: 'video',
      })),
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

  private async getMarketplaceModels(pagination: PaginationDto, filters: any) {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    const where = {
      status: 'READY' as any,
      visibility: 'PUBLIC' as any,
      price: { gt: 0 },
      ...(filters?.priceRange && {
        price: {
          gte: filters.priceRange.min,
          lte: filters.priceRange.max,
        },
      }),
      ...(filters?.licenseType && { licenseType: filters.licenseType }),
    };

    const [models, total] = await Promise.all([
      this.prisma.aIModel.findMany({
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
        },
        orderBy: [
          { rating: 'desc' },
          { totalRevenue: 'desc' },
          { callCount: 'desc' },
        ],
      }),
      this.prisma.aIModel.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: models.map(model => ({
        ...model,
        itemType: 'model',
      })),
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

  private async getMixedMarketplaceItems(pagination: PaginationDto, filters: any) {
    // For mixed results, we'll get top items from both categories
    const { page = 1, limit = 20 } = pagination;
    const videoLimit = Math.ceil(limit / 2);
    const modelLimit = limit - videoLimit;

    const [videos, models] = await Promise.all([
      this.getMarketplaceVideos({ page: 1, limit: videoLimit }, filters),
      this.getMarketplaceModels({ page: 1, limit: modelLimit }, filters),
    ]);

    // Interleave results
    const mixedData = [];
    const maxLength = Math.max(videos.data.length, models.data.length);
    
    for (let i = 0; i < maxLength; i++) {
      if (i < videos.data.length) mixedData.push(videos.data[i]);
      if (i < models.data.length) mixedData.push(models.data[i]);
    }

    return {
      data: mixedData.slice(0, limit),
      pagination: {
        page,
        limit,
        total: videos.pagination.total + models.pagination.total,
        totalPages: Math.ceil((videos.pagination.total + models.pagination.total) / limit),
        hasNext: mixedData.length === limit,
        hasPrev: page > 1,
      },
    };
  }

  async purchaseLicense(
    buyerId: string,
    itemId: string,
    itemType: 'video' | 'model',
    licenseType: LicenseType,
    paymentMethod: string = 'credits'
  ) {
    // Get item details
    let item;
    let price;
    
    if (itemType === 'video') {
      item = await this.prisma.video.findUnique({
        where: { id: itemId },
        include: { creator: true },
      });
      price = item?.price;
    } else {
      item = await this.prisma.aIModel.findUnique({
        where: { id: itemId },
        include: { creator: true },
      });
      price = item?.price;
    }

    if (!item) {
      throw new NotFoundException('项目不存在');
    }

    if (!price || price <= 0) {
      throw new BadRequestException('该项目不可购买');
    }

    if (item.creatorId === buyerId) {
      throw new BadRequestException('不能购买自己的项目');
    }

    // Check buyer's balance
    const buyer = await this.prisma.user.findUnique({
      where: { id: buyerId },
      select: { creditBalance: true },
    });

    if (!buyer || buyer.creditBalance < price) {
      throw new BadRequestException('积分余额不足');
    }

    // Calculate fees
    const platformFee = price * 0.15; // 15% platform fee
    const creatorShare = price - platformFee;

    // Create license
    const license = await this.licenseService.createLicense({
      type: licenseType,
      price,
      licensorId: item.creatorId,
      videoId: itemType === 'video' ? itemId : undefined,
      modelId: itemType === 'model' ? itemId : undefined,
    });

    // Create transaction
    const transaction = await this.prisma.transaction.create({
      data: {
        type: 'LICENSE_PURCHASE',
        amount: price,
        currency: 'USD',
        paymentMethod,
        description: `购买${itemType === 'video' ? '视频' : '模型'}许可: ${item.name || item.title}`,
        platformFee,
        creatorShare,
        status: TransactionStatus.COMPLETED,
        userId: buyerId,
        licenseId: license.id,
        ...(itemType === 'model' && { modelId: itemId }),
        processedAt: new Date(),
      },
    });

    // Update balances
    await Promise.all([
      this.prisma.user.update({
        where: { id: buyerId },
        data: {
          creditBalance: {
            decrement: price,
          },
        },
      }),
      this.prisma.user.update({
        where: { id: item.creatorId },
        data: {
          creditBalance: {
            increment: creatorShare,
          },
          totalEarnings: {
            increment: creatorShare,
          },
        },
      }),
    ]);

    // Create earning record for creator
    await this.prisma.earning.create({
      data: {
        type: itemType === 'video' ? 'VIDEO_LICENSE' : 'MODEL_LICENSE',
        amount: creatorShare,
        currency: 'USD',
        sourceId: itemId,
        sourceType: itemType,
        description: `${itemType === 'video' ? '视频' : '模型'}授权收益`,
        userId: item.creatorId,
        ...(itemType === 'video' && { videoId: itemId }),
        paidAt: new Date(),
      },
    });

    return {
      license,
      transaction,
      message: '购买成功',
    };
  }

  async getTopSellers(type?: 'video' | 'model', limit: number = 10) {
    if (type === 'video') {
      return this.prisma.video.findMany({
        where: {
          status: 'PUBLISHED',
          visibility: 'PUBLIC',
          price: { gt: 0 },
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
          totalRevenue: 'desc',
        },
      });
    } else if (type === 'model') {
      return this.prisma.aIModel.findMany({
        where: {
          status: 'READY',
          visibility: 'PUBLIC',
          price: { gt: 0 },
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
          totalRevenue: 'desc',
        },
      });
    } else {
      // Get mixed top sellers
      const [topVideos, topModels] = await Promise.all([
        this.getTopSellers('video', Math.ceil(limit / 2)),
        this.getTopSellers('model', Math.floor(limit / 2)),
      ]);

      return [
        ...topVideos.map(v => ({ ...v, itemType: 'video' })),
        ...topModels.map(m => ({ ...m, itemType: 'model' })),
      ];
    }
  }

  async getCreatorEarnings(creatorId: string, pagination: PaginationDto) {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    const [earnings, total] = await Promise.all([
      this.prisma.earning.findMany({
        where: { userId: creatorId },
        skip,
        take: limit,
        include: {
          video: {
            select: {
              id: true,
              title: true,
              thumbnail: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.earning.count({
        where: { userId: creatorId },
      }),
    ]);

    const totalPages = Math.ceil(total / limit);

    // Calculate summary stats
    const summaryStats = await this.prisma.earning.groupBy({
      by: ['type'],
      where: { userId: creatorId },
      _sum: { amount: true },
      _count: true,
    });

    return {
      data: earnings,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
      summary: {
        totalEarnings: summaryStats.reduce((sum, stat) => sum + (stat._sum.amount || 0), 0),
        earningsByType: summaryStats.reduce((acc, stat) => {
          acc[stat.type] = {
            amount: stat._sum.amount || 0,
            count: stat._count,
          };
          return acc;
        }, {}),
      },
    };
  }

  async getMarketplaceStats() {
    const [
      totalVideos,
      totalModels,
      totalTransactions,
      totalRevenue,
      activeCreators,
    ] = await Promise.all([
      this.prisma.video.count({
        where: {
          status: 'PUBLISHED',
          visibility: 'PUBLIC',
          price: { gt: 0 },
        },
      }),
      this.prisma.aIModel.count({
        where: {
          status: 'READY',
          visibility: 'PUBLIC',
          price: { gt: 0 },
        },
      }),
      this.prisma.transaction.count({
        where: {
          status: TransactionStatus.COMPLETED,
        },
      }),
      this.prisma.transaction.aggregate({
        where: {
          status: TransactionStatus.COMPLETED,
        },
        _sum: { amount: true },
      }),
      this.prisma.user.count({
        where: {
          totalEarnings: { gt: 0 },
        },
      }),
    ]);

    return {
      totalVideos,
      totalModels,
      totalItems: totalVideos + totalModels,
      totalTransactions,
      totalRevenue: totalRevenue._sum.amount || 0,
      activeCreators,
    };
  }

  async searchMarketplace(query: string, pagination: PaginationDto) {
    const { page = 1, limit = 20 } = pagination;
    const videoLimit = Math.ceil(limit / 2);
    const modelLimit = limit - videoLimit;

    const [videos, models] = await Promise.all([
      this.prisma.video.findMany({
        where: {
          status: 'PUBLISHED',
          visibility: 'PUBLIC',
          price: { gt: 0 },
          OR: [
            { title: { contains: query, mode: 'insensitive' } },
            { description: { contains: query, mode: 'insensitive' } },
            { tags: { has: query } },
          ],
        },
        take: videoLimit,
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
          totalRevenue: 'desc',
        },
      }),
      this.prisma.aIModel.findMany({
        where: {
          status: 'READY',
          visibility: 'PUBLIC',
          price: { gt: 0 },
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { description: { contains: query, mode: 'insensitive' } },
          ],
        },
        take: modelLimit,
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
          totalRevenue: 'desc',
        },
      }),
    ]);

    const mixedResults = [
      ...videos.map(v => ({ ...v, itemType: 'video' })),
      ...models.map(m => ({ ...m, itemType: 'model' })),
    ];

    return {
      data: mixedResults,
      pagination: {
        page,
        limit,
        total: mixedResults.length,
        totalPages: Math.ceil(mixedResults.length / limit),
        hasNext: false, // Simplified for search
        hasPrev: page > 1,
      },
    };
  }

  private async getMixedMarketplaceItems(pagination: PaginationDto, filters: any) {
    const { page = 1, limit = 20 } = pagination;
    
    // Get top items from both categories
    const [videos, models] = await Promise.all([
      this.getMarketplaceVideos({ page: 1, limit: Math.ceil(limit / 2) }, filters),
      this.getMarketplaceModels({ page: 1, limit: Math.floor(limit / 2) }, filters),
    ]);

    // Combine and sort by revenue/popularity
    const allItems = [
      ...videos.data,
      ...models.data,
    ].sort((a, b) => {
      const aRevenue = a.totalRevenue || 0;
      const bRevenue = b.totalRevenue || 0;
      return bRevenue - aRevenue;
    });

    return {
      data: allItems.slice(0, limit),
      pagination: {
        page,
        limit,
        total: videos.pagination.total + models.pagination.total,
        totalPages: Math.ceil((videos.pagination.total + models.pagination.total) / limit),
        hasNext: allItems.length === limit,
        hasPrev: page > 1,
      },
    };
  }
}