import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { CacheModule } from '@nestjs/cache-manager';
import { BullModule } from '@nestjs/bull';
import { ScheduleModule } from '@nestjs/schedule';
import * as redisStore from 'cache-manager-redis-store';

import { PrismaModule } from './common/prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { VideosModule } from './videos/videos.module';
import { ModelsModule } from './models/models.module';
import { MarketplaceModule } from './marketplace/marketplace.module';
import { RecommendationsModule } from './recommendations/recommendations.module';
import { BlockchainModule } from './blockchain/blockchain.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),

    // Rate limiting
    ThrottlerModule.forRootAsync({
      useFactory: () => ({
        ttl: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
        limit: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
      }),
    }),

    // Caching
    CacheModule.registerAsync({
      isGlobal: true,
      useFactory: () => ({
        store: redisStore,
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT) || 6379,
        ttl: 3600, // 1 hour default TTL
      }),
    }),

    // Job queues
    BullModule.forRootAsync({
      useFactory: () => ({
        redis: {
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT) || 6379,
        },
      }),
    }),

    // Task scheduling
    ScheduleModule.forRoot(),

    // Core modules
    PrismaModule,
    AuthModule,
    UsersModule,
    VideosModule,
    ModelsModule,
    MarketplaceModule,
    RecommendationsModule,
    BlockchainModule,
    AnalyticsModule,
    NotificationsModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}