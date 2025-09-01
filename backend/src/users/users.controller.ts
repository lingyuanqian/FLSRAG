import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: '获取用户列表' })
  @ApiResponse({ status: 200, description: '获取成功' })
  findAll(@Query() pagination: PaginationDto) {
    return this.usersService.findAll(pagination);
  }

  @Public()
  @Get(':username')
  @ApiOperation({ summary: '根据用户名获取用户信息' })
  @ApiResponse({ status: 200, description: '获取成功' })
  @ApiResponse({ status: 404, description: '用户不存在' })
  findByUsername(@Param('username') username: string) {
    return this.usersService.findByUsername(username);
  }

  @ApiBearerAuth()
  @Patch('profile')
  @ApiOperation({ summary: '更新当前用户信息' })
  @ApiResponse({ status: 200, description: '更新成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  updateProfile(@CurrentUser() user: any, @Body() updateUserDto: UpdateUserDto) {
    return this.usersService.update(user.id, updateUserDto);
  }

  @ApiBearerAuth()
  @Post('follow/:userId')
  @ApiOperation({ summary: '关注用户' })
  @ApiResponse({ status: 201, description: '关注成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  follow(@CurrentUser() user: any, @Param('userId') userId: string) {
    return this.usersService.follow(user.id, userId);
  }

  @ApiBearerAuth()
  @Delete('follow/:userId')
  @ApiOperation({ summary: '取消关注' })
  @ApiResponse({ status: 200, description: '取消关注成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  unfollow(@CurrentUser() user: any, @Param('userId') userId: string) {
    return this.usersService.unfollow(user.id, userId);
  }

  @Public()
  @Get(':userId/followers')
  @ApiOperation({ summary: '获取用户粉丝列表' })
  @ApiResponse({ status: 200, description: '获取成功' })
  getFollowers(@Param('userId') userId: string, @Query() pagination: PaginationDto) {
    return this.usersService.getFollowers(userId, pagination);
  }

  @Public()
  @Get(':userId/following')
  @ApiOperation({ summary: '获取用户关注列表' })
  @ApiResponse({ status: 200, description: '获取成功' })
  getFollowing(@Param('userId') userId: string, @Query() pagination: PaginationDto) {
    return this.usersService.getFollowing(userId, pagination);
  }

  @ApiBearerAuth()
  @Get('earnings/history')
  @ApiOperation({ summary: '获取收益历史' })
  @ApiResponse({ status: 200, description: '获取成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  getEarnings(@CurrentUser() user: any, @Query() pagination: PaginationDto) {
    return this.usersService.getUserEarnings(user.id, pagination);
  }

  @ApiBearerAuth()
  @Get('stats/dashboard')
  @ApiOperation({ summary: '获取用户统计数据' })
  @ApiResponse({ status: 200, description: '获取成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  getUserStats(@CurrentUser() user: any) {
    return this.usersService.getUserStats(user.id);
  }
}