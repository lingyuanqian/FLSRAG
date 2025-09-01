import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';

import { VideosService } from './videos.service';
import { CreateVideoDto } from './dto/create-video.dto';
import { UpdateVideoDto } from './dto/update-video.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { FileUploadService } from './services/file-upload.service';

@ApiTags('videos')
@Controller('videos')
export class VideosController {
  constructor(
    private readonly videosService: VideosService,
    private readonly fileUploadService: FileUploadService,
  ) {}

  @ApiBearerAuth()
  @Post()
  @ApiOperation({ summary: '创建视频' })
  @ApiResponse({ status: 201, description: '创建成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  create(@Body() createVideoDto: CreateVideoDto, @CurrentUser() user: any) {
    return this.videosService.create(createVideoDto, user.id);
  }

  @ApiBearerAuth()
  @Post('upload')
  @UseInterceptors(FileInterceptor('video'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: '上传视频文件' })
  @ApiResponse({ status: 201, description: '上传成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  async uploadVideo(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: any,
    @Body() metadata: any,
  ) {
    const uploadResult = await this.fileUploadService.uploadVideo(file, user.id);
    
    const createVideoDto: CreateVideoDto = {
      title: metadata.title || file.originalname,
      description: metadata.description,
      videoUrl: uploadResult.url,
      thumbnail: uploadResult.thumbnailUrl,
      duration: uploadResult.duration,
      fileSize: file.size,
      resolution: uploadResult.resolution,
      format: uploadResult.format,
      tags: metadata.tags ? JSON.parse(metadata.tags) : [],
      categories: metadata.categories ? JSON.parse(metadata.categories) : [],
      ...metadata,
    };

    return this.videosService.create(createVideoDto, user.id);
  }

  @Public()
  @Get()
  @ApiOperation({ summary: '获取视频列表' })
  @ApiResponse({ status: 200, description: '获取成功' })
  findAll(
    @Query() pagination: PaginationDto,
    @Query('creatorId') creatorId?: string,
    @Query('tags') tags?: string,
    @Query('categories') categories?: string,
  ) {
    const filters = {
      ...(creatorId && { creatorId }),
      ...(tags && { tags: tags.split(',') }),
      ...(categories && { categories: categories.split(',') }),
    };

    return this.videosService.findAll(pagination, filters);
  }

  @Public()
  @Get('trending')
  @ApiOperation({ summary: '获取热门视频' })
  @ApiResponse({ status: 200, description: '获取成功' })
  getTrending(@Query() pagination: PaginationDto) {
    return this.videosService.getTrendingVideos(pagination);
  }

  @Public()
  @Get('search')
  @ApiOperation({ summary: '搜索视频' })
  @ApiResponse({ status: 200, description: '搜索成功' })
  search(
    @Query('q') query: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.videosService.searchVideos(query, pagination);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: '获取视频详情' })
  @ApiResponse({ status: 200, description: '获取成功' })
  @ApiResponse({ status: 404, description: '视频不存在' })
  findOne(@Param('id') id: string, @CurrentUser() user?: any) {
    return this.videosService.findOne(id, user?.id);
  }

  @ApiBearerAuth()
  @Patch(':id')
  @ApiOperation({ summary: '更新视频信息' })
  @ApiResponse({ status: 200, description: '更新成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  @ApiResponse({ status: 404, description: '视频不存在' })
  update(
    @Param('id') id: string,
    @Body() updateVideoDto: UpdateVideoDto,
    @CurrentUser() user: any,
  ) {
    return this.videosService.update(id, updateVideoDto, user.id);
  }

  @ApiBearerAuth()
  @Delete(':id')
  @ApiOperation({ summary: '删除视频' })
  @ApiResponse({ status: 200, description: '删除成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  @ApiResponse({ status: 404, description: '视频不存在' })
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.videosService.remove(id, user.id);
  }

  @ApiBearerAuth()
  @Post(':id/like')
  @ApiOperation({ summary: '点赞视频' })
  @ApiResponse({ status: 201, description: '点赞成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  likeVideo(@Param('id') id: string, @CurrentUser() user: any) {
    return this.videosService.likeVideo(id, user.id);
  }

  @ApiBearerAuth()
  @Delete(':id/like')
  @ApiOperation({ summary: '取消点赞' })
  @ApiResponse({ status: 200, description: '取消点赞成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  unlikeVideo(@Param('id') id: string, @CurrentUser() user: any) {
    return this.videosService.unlikeVideo(id, user.id);
  }

  @Public()
  @Get(':id/comments')
  @ApiOperation({ summary: '获取视频评论' })
  @ApiResponse({ status: 200, description: '获取成功' })
  getComments(@Param('id') id: string, @Query() pagination: PaginationDto) {
    return this.videosService.getComments(id, pagination);
  }

  @ApiBearerAuth()
  @Post(':id/comments')
  @ApiOperation({ summary: '添加评论' })
  @ApiResponse({ status: 201, description: '评论成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  addComment(
    @Param('id') id: string,
    @Body() body: { content: string; parentId?: string },
    @CurrentUser() user: any,
  ) {
    return this.videosService.addComment(id, user.id, body.content, body.parentId);
  }

  @ApiBearerAuth()
  @Post(':id/report')
  @ApiOperation({ summary: '举报视频' })
  @ApiResponse({ status: 201, description: '举报成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  reportVideo(
    @Param('id') id: string,
    @Body() body: { reason: string; description?: string },
    @CurrentUser() user: any,
  ) {
    return this.videosService.reportVideo(id, user.id, body.reason, body.description);
  }
}