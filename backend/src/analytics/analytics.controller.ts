import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

import { AnalyticsService } from './analytics.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Public()
  @Post('view')
  @ApiOperation({ summary: '记录视频观看' })
  @ApiResponse({ status: 201, description: '记录成功' })
  recordView(
    @Body() body: {
      videoId: string;
      userId?: string;
      metadata?: any;
    },
  ) {
    return this.analyticsService.recordView(
      body.videoId,
      body.userId,
      body.metadata,
    );
  }

  @ApiBearerAuth()
  @Get('video/:videoId')
  @ApiOperation({ summary: '获取视频分析数据' })
  @ApiResponse({ status: 200, description: '获取成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  getVideoAnalytics(
    @Param('videoId') videoId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @CurrentUser() user: any,
  ) {
    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate) : new Date();

    return this.analyticsService.getVideoAnalytics(videoId, { start, end });
  }

  @ApiBearerAuth()
  @Get('user/dashboard')
  @ApiOperation({ summary: '获取用户分析面板数据' })
  @ApiResponse({ status: 200, description: '获取成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  getUserAnalytics(
    @CurrentUser() user: any,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate) : new Date();

    return this.analyticsService.getUserAnalytics(user.id, { start, end });
  }

  @ApiBearerAuth()
  @Get('platform/overview')
  @ApiOperation({ summary: '获取平台分析概览' })
  @ApiResponse({ status: 200, description: '获取成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  getPlatformAnalytics(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate) : new Date();

    return this.analyticsService.getPlatformAnalytics({ start, end });
  }
}