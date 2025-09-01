import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Patch,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

import { RecommendationsService, RecommendationConfig } from './recommendations.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';

@ApiTags('recommendations')
@Controller('recommendations')
export class RecommendationsController {
  constructor(private readonly recommendationsService: RecommendationsService) {}

  @ApiBearerAuth()
  @Post('personalized')
  @ApiOperation({ summary: '获取个性化推荐' })
  @ApiResponse({ status: 200, description: '推荐成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  getPersonalizedRecommendations(
    @CurrentUser() user: any,
    @Body() body: { config: RecommendationConfig; limit?: number },
  ) {
    return this.recommendationsService.getPersonalizedRecommendations(
      user.id,
      body.config,
      body.limit,
    );
  }

  @Public()
  @Get('video/:videoId')
  @ApiOperation({ summary: '获取相关视频推荐' })
  @ApiResponse({ status: 200, description: '推荐成功' })
  getVideoRecommendations(
    @Param('videoId') videoId: string,
    @Query('limit') limit?: number,
  ) {
    return this.recommendationsService.getVideoRecommendations(videoId, limit);
  }

  @Public()
  @Get('trending')
  @ApiOperation({ summary: '获取趋势推荐' })
  @ApiResponse({ status: 200, description: '获取成功' })
  getTrendingRecommendations(
    @CurrentUser() user: any,
    @Query('timeframe') timeframe?: '1h' | '6h' | '24h' | '7d',
    @Query('limit') limit?: number,
  ) {
    return this.recommendationsService.getTrendingRecommendations(
      user?.id,
      timeframe,
      limit,
    );
  }

  @ApiBearerAuth()
  @Patch('preferences')
  @ApiOperation({ summary: '更新推荐偏好' })
  @ApiResponse({ status: 200, description: '更新成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  updatePreferences(
    @CurrentUser() user: any,
    @Body() preferences: any,
  ) {
    return this.recommendationsService.updateUserPreferences(user.id, preferences);
  }

  @ApiBearerAuth()
  @Get('explain/:videoId')
  @ApiOperation({ summary: '获取推荐解释' })
  @ApiResponse({ status: 200, description: '获取成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  getRecommendationExplanation(
    @CurrentUser() user: any,
    @Param('videoId') videoId: string,
  ) {
    return this.recommendationsService.getRecommendationExplanation(user.id, videoId);
  }
}