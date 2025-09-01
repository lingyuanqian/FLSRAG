import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { PrismaService } from '../../common/prisma/prisma.service';
import { PaymentService } from './payment.service';

@Injectable()
export class RevenueService {
  private readonly logger = new Logger(RevenueService.name);

  constructor(
    private prisma: PrismaService,
    private paymentService: PaymentService,
  ) {}

  // 每日收益结算
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async dailyRevenueSettlement() {
    this.logger.log('开始每日收益结算...');

    try {
      // Get all pending earnings from yesterday
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const pendingEarnings = await this.prisma.earning.findMany({
        where: {
          createdAt: {
            gte: yesterday,
            lt: todayStart,
          },
          paidAt: null,
        },
        include: {
          user: true,
        },
      });

      // Group earnings by user
      const earningsByUser = pendingEarnings.reduce((acc, earning) => {
        if (!acc[earning.userId]) {
          acc[earning.userId] = {
            user: earning.user,
            totalAmount: 0,
            earnings: [],
          };
        }
        acc[earning.userId].totalAmount += earning.amount;
        acc[earning.userId].earnings.push(earning);
        return acc;
      }, {});

      // Process payouts
      for (const [userId, data] of Object.entries(earningsByUser)) {
        const { user, totalAmount, earnings } = data as any;
        
        if (totalAmount >= 10) { // Minimum payout threshold
          try {
            // TODO: Create actual payout
            // For now, just mark as paid and add to credit balance
            
            await this.prisma.user.update({
              where: { id: userId },
              data: {
                creditBalance: {
                  increment: totalAmount,
                },
              },
            });

            // Mark earnings as paid
            await this.prisma.earning.updateMany({
              where: {
                id: {
                  in: earnings.map(e => e.id),
                },
              },
              data: {
                paidAt: new Date(),
              },
            });

            this.logger.log(`用户 ${user.username} 收益结算完成: $${totalAmount}`);
          } catch (error) {
            this.logger.error(`用户 ${userId} 收益结算失败:`, error);
          }
        }
      }

      this.logger.log('每日收益结算完成');
    } catch (error) {
      this.logger.error('每日收益结算失败:', error);
    }
  }

  async calculateVideoRevenue(videoId: string, period: { start: Date; end: Date }) {
    const analytics = await this.prisma.analytics.findMany({
      where: {
        entityType: 'video',
        entityId: videoId,
        date: {
          gte: period.start,
          lte: period.end,
        },
      },
    });

    const totalViews = analytics.reduce((sum, a) => sum + a.views, 0);
    const totalWatchTime = analytics.reduce((sum, a) => sum + a.watchTime, 0);

    // Revenue calculation formula
    const baseRate = 0.001; // $0.001 per view
    const watchTimeBonus = totalWatchTime * 0.00001; // Bonus for watch time
    const engagementBonus = analytics.reduce((sum, a) => sum + (a.engagement * 0.01), 0);

    const totalRevenue = (totalViews * baseRate) + watchTimeBonus + engagementBonus;

    return {
      videoId,
      period,
      metrics: {
        totalViews,
        totalWatchTime,
        averageEngagement: analytics.length > 0 
          ? analytics.reduce((sum, a) => sum + a.engagement, 0) / analytics.length 
          : 0,
      },
      revenue: {
        baseRevenue: totalViews * baseRate,
        watchTimeBonus,
        engagementBonus,
        totalRevenue,
      },
    };
  }

  async calculateModelRevenue(modelId: string, period: { start: Date; end: Date }) {
    const transactions = await this.prisma.transaction.findMany({
      where: {
        modelId,
        type: 'MODEL_CALL',
        status: 'COMPLETED',
        processedAt: {
          gte: period.start,
          lte: period.end,
        },
      },
    });

    const totalCalls = transactions.length;
    const totalRevenue = transactions.reduce((sum, t) => sum + t.creatorShare, 0);
    const averageCallPrice = totalCalls > 0 ? totalRevenue / totalCalls : 0;

    return {
      modelId,
      period,
      metrics: {
        totalCalls,
        averageCallPrice,
      },
      revenue: {
        totalRevenue,
        platformFees: transactions.reduce((sum, t) => sum + t.platformFee, 0),
        creatorShare: totalRevenue,
      },
    };
  }

  async generateRevenueReport(userId: string, period: { start: Date; end: Date }) {
    const [
      videoRevenues,
      modelRevenues,
      directEarnings,
      transactions,
    ] = await Promise.all([
      // Video revenues
      this.prisma.video.findMany({
        where: { creatorId: userId },
        select: { id: true, title: true },
      }).then(videos => 
        Promise.all(
          videos.map(v => this.calculateVideoRevenue(v.id, period))
        )
      ),
      
      // Model revenues
      this.prisma.aIModel.findMany({
        where: { creatorId: userId },
        select: { id: true, name: true },
      }).then(models => 
        Promise.all(
          models.map(m => this.calculateModelRevenue(m.id, period))
        )
      ),

      // Direct earnings (rewards, referrals, etc.)
      this.prisma.earning.findMany({
        where: {
          userId,
          createdAt: {
            gte: period.start,
            lte: period.end,
          },
        },
      }),

      // All transactions
      this.prisma.transaction.findMany({
        where: {
          userId,
          status: 'COMPLETED',
          processedAt: {
            gte: period.start,
            lte: period.end,
          },
        },
      }),
    ]);

    const totalVideoRevenue = videoRevenues.reduce((sum, vr) => sum + vr.revenue.totalRevenue, 0);
    const totalModelRevenue = modelRevenues.reduce((sum, mr) => sum + mr.revenue.totalRevenue, 0);
    const totalDirectEarnings = directEarnings.reduce((sum, e) => sum + e.amount, 0);
    const totalRevenue = totalVideoRevenue + totalModelRevenue + totalDirectEarnings;

    return {
      period,
      summary: {
        totalRevenue,
        videoRevenue: totalVideoRevenue,
        modelRevenue: totalModelRevenue,
        directEarnings: totalDirectEarnings,
        transactionCount: transactions.length,
      },
      breakdown: {
        videos: videoRevenues,
        models: modelRevenues,
        earnings: directEarnings,
        transactions,
      },
    };
  }

  async getTopEarners(period: { start: Date; end: Date }, limit: number = 10) {
    const earningsByUser = await this.prisma.earning.groupBy({
      by: ['userId'],
      where: {
        createdAt: {
          gte: period.start,
          lte: period.end,
        },
      },
      _sum: {
        amount: true,
      },
      orderBy: {
        _sum: {
          amount: 'desc',
        },
      },
      take: limit,
    });

    // Get user details
    const topEarners = await Promise.all(
      earningsByUser.map(async (earning) => {
        const user = await this.prisma.user.findUnique({
          where: { id: earning.userId },
          select: {
            id: true,
            username: true,
            displayName: true,
            avatar: true,
            reputationScore: true,
          },
        });

        return {
          user,
          totalEarnings: earning._sum.amount || 0,
        };
      })
    );

    return topEarners;
  }

  async distributePlatformRewards() {
    this.logger.log('开始分发平台奖励...');

    try {
      // Reward top performers
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const topCreators = await this.getTopEarners({
        start: yesterday,
        end: todayStart,
      }, 5);

      for (let i = 0; i < topCreators.length; i++) {
        const creator = topCreators[i];
        const rewardAmount = [50, 30, 20, 15, 10][i]; // Decreasing rewards

        await this.prisma.earning.create({
          data: {
            type: 'PLATFORM_REWARD',
            amount: rewardAmount,
            currency: 'USD',
            description: `每日创作者奖励 - 第${i + 1}名`,
            userId: creator.user.id,
            paidAt: new Date(),
          },
        });
      }

      this.logger.log('平台奖励分发完成');
    } catch (error) {
      this.logger.error('平台奖励分发失败:', error);
    }
  }
}