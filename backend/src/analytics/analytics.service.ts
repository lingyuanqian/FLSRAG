import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { PrismaService } from '../common/prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(private prisma: PrismaService) {}

  async recordView(videoId: string, userId?: string, metadata?: {
    deviceType?: string;
    location?: string;
    referrer?: string;
    watchTime?: number;
  }) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // 更新或创建今日分析记录
      await this.prisma.analytics.upsert({
        where: {
          entityType_entityId_date: {
            entityType: 'video',
            entityId: videoId,
            date: today,
          },
        },
        update: {
          views: { increment: 1 },
          ...(userId && { uniqueViews: { increment: 1 } }),
          ...(metadata?.watchTime && { watchTime: { increment: metadata.watchTime } }),
        },
        create: {
          entityType: 'video',
          entityId: videoId,
          date: today,
          views: 1,
          uniqueViews: userId ? 1 : 0,
          watchTime: metadata?.watchTime || 0,
          demographics: {},
          geoData: {},
          deviceData: {},
        },
      });

      // 更新视频表的计数器
      await this.prisma.video.update({
        where: { id: videoId },
        data: {
          viewCount: { increment: 1 },
        },
      });

    } catch (error) {
      this.logger.error(`记录观看失败: ${videoId}`, error);
    }
  }

  async getVideoAnalytics(videoId: string, period: {
    start: Date;
    end: Date;
  }) {
    const analytics = await this.prisma.analytics.findMany({
      where: {
        entityType: 'video',
        entityId: videoId,
        date: {
          gte: period.start,
          lte: period.end,
        },
      },
      orderBy: { date: 'asc' },
    });

    const summary = analytics.reduce(
      (acc, record) => ({
        totalViews: acc.totalViews + record.views,
        totalUniqueViews: acc.totalUniqueViews + record.uniqueViews,
        totalWatchTime: acc.totalWatchTime + record.watchTime,
        avgEngagement: acc.avgEngagement + record.engagement,
      }),
      { totalViews: 0, totalUniqueViews: 0, totalWatchTime: 0, avgEngagement: 0 }
    );

    if (analytics.length > 0) {
      summary.avgEngagement /= analytics.length;
    }

    return {
      period,
      summary,
      dailyData: analytics,
    };
  }

  async getUserAnalytics(userId: string, period: {
    start: Date;
    end: Date;
  }) {
    // 获取用户创建的视频分析
    const userVideos = await this.prisma.video.findMany({
      where: { creatorId: userId },
      select: { id: true },
    });

    const videoIds = userVideos.map(v => v.id);

    const analytics = await this.prisma.analytics.findMany({
      where: {
        entityType: 'video',
        entityId: { in: videoIds },
        date: {
          gte: period.start,
          lte: period.end,
        },
      },
    });

    const summary = analytics.reduce(
      (acc, record) => ({
        totalViews: acc.totalViews + record.views,
        totalUniqueViews: acc.totalUniqueViews + record.uniqueViews,
        totalWatchTime: acc.totalWatchTime + record.watchTime,
      }),
      { totalViews: 0, totalUniqueViews: 0, totalWatchTime: 0 }
    );

    // 按日期聚合数据
    const dailyData = this.aggregateByDate(analytics);

    return {
      period,
      summary,
      dailyData,
      videoCount: userVideos.length,
    };
  }

  async getPlatformAnalytics(period: {
    start: Date;
    end: Date;
  }) {
    const [
      totalViews,
      totalUsers,
      totalVideos,
      totalModels,
      totalRevenue,
    ] = await Promise.all([
      this.prisma.analytics.aggregate({
        where: {
          date: {
            gte: period.start,
            lte: period.end,
          },
        },
        _sum: { views: true, uniqueViews: true, watchTime: true },
      }),
      this.prisma.user.count({
        where: {
          createdAt: {
            gte: period.start,
            lte: period.end,
          },
        },
      }),
      this.prisma.video.count({
        where: {
          createdAt: {
            gte: period.start,
            lte: period.end,
          },
        },
      }),
      this.prisma.aIModel.count({
        where: {
          createdAt: {
            gte: period.start,
            lte: period.end,
          },
        },
      }),
      this.prisma.transaction.aggregate({
        where: {
          status: 'COMPLETED',
          processedAt: {
            gte: period.start,
            lte: period.end,
          },
        },
        _sum: { amount: true },
      }),
    ]);

    return {
      period,
      summary: {
        totalViews: totalViews._sum.views || 0,
        totalUniqueViews: totalViews._sum.uniqueViews || 0,
        totalWatchTime: totalViews._sum.watchTime || 0,
        newUsers: totalUsers,
        newVideos: totalVideos,
        newModels: totalModels,
        totalRevenue: totalRevenue._sum.amount || 0,
      },
    };
  }

  // 每日数据聚合任务
  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async dailyAnalyticsAggregation() {
    this.logger.log('开始每日分析数据聚合...');

    try {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // 聚合视频数据
      await this.aggregateVideoAnalytics(yesterday);
      
      // 聚合用户数据
      await this.aggregateUserAnalytics(yesterday);
      
      // 聚合平台数据
      await this.aggregatePlatformAnalytics(yesterday);

      this.logger.log('每日分析数据聚合完成');
    } catch (error) {
      this.logger.error('每日分析数据聚合失败:', error);
    }
  }

  private async aggregateVideoAnalytics(date: Date) {
    // TODO: 实现视频分析数据聚合
    // 这里可以计算更复杂的指标，如用户留存、转化率等
  }

  private async aggregateUserAnalytics(date: Date) {
    // TODO: 实现用户分析数据聚合
    // 这里可以分析用户行为模式、活跃度等
  }

  private async aggregatePlatformAnalytics(date: Date) {
    // TODO: 实现平台级分析数据聚合
    // 这里可以计算平台整体健康度指标
  }

  private aggregateByDate(analytics: any[]) {
    const dailyData = {};

    analytics.forEach(record => {
      const dateKey = record.date.toISOString().split('T')[0];
      
      if (!dailyData[dateKey]) {
        dailyData[dateKey] = {
          date: dateKey,
          views: 0,
          uniqueViews: 0,
          watchTime: 0,
          engagement: 0,
        };
      }

      dailyData[dateKey].views += record.views;
      dailyData[dateKey].uniqueViews += record.uniqueViews;
      dailyData[dateKey].watchTime += record.watchTime;
      dailyData[dateKey].engagement += record.engagement;
    });

    return Object.values(dailyData);
  }
}