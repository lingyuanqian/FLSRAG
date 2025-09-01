import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Delete,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

import { MarketplaceService } from './marketplace.service';
import { PaymentService } from './services/payment.service';
import { LicenseService } from './services/license.service';
import { RevenueService } from './services/revenue.service';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('marketplace')
@Controller('marketplace')
export class MarketplaceController {
  constructor(
    private readonly marketplaceService: MarketplaceService,
    private readonly paymentService: PaymentService,
    private readonly licenseService: LicenseService,
    private readonly revenueService: RevenueService,
  ) {}

  @Public()
  @Get('items')
  @ApiOperation({ summary: '获取市场商品列表' })
  @ApiResponse({ status: 200, description: '获取成功' })
  getMarketplaceItems(
    @Query() pagination: PaginationDto,
    @Query('type') type?: 'video' | 'model',
    @Query('category') category?: string,
    @Query('minPrice') minPrice?: number,
    @Query('maxPrice') maxPrice?: number,
    @Query('licenseType') licenseType?: string,
  ) {
    const filters = {
      ...(type && { type }),
      ...(category && { category }),
      ...(minPrice !== undefined || maxPrice !== undefined) && {
        priceRange: {
          min: minPrice || 0,
          max: maxPrice || Number.MAX_SAFE_INTEGER,
        },
      },
      ...(licenseType && { licenseType: licenseType as any }),
    };

    return this.marketplaceService.getMarketplaceItems(pagination, filters);
  }

  @Public()
  @Get('search')
  @ApiOperation({ summary: '搜索市场商品' })
  @ApiResponse({ status: 200, description: '搜索成功' })
  searchMarketplace(
    @Query('q') query: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.marketplaceService.searchMarketplace(query, pagination);
  }

  @Public()
  @Get('top-sellers')
  @ApiOperation({ summary: '获取热销商品' })
  @ApiResponse({ status: 200, description: '获取成功' })
  getTopSellers(
    @Query('type') type?: 'video' | 'model',
    @Query('limit') limit?: number,
  ) {
    return this.marketplaceService.getTopSellers(type, limit);
  }

  @Public()
  @Get('stats')
  @ApiOperation({ summary: '获取市场统计数据' })
  @ApiResponse({ status: 200, description: '获取成功' })
  getMarketplaceStats() {
    return this.marketplaceService.getMarketplaceStats();
  }

  @ApiBearerAuth()
  @Post('purchase')
  @ApiOperation({ summary: '购买许可证' })
  @ApiResponse({ status: 201, description: '购买成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  @ApiResponse({ status: 400, description: '购买失败' })
  purchaseLicense(
    @Body() body: {
      itemId: string;
      itemType: 'video' | 'model';
      licenseType: string;
      paymentMethod?: string;
    },
    @CurrentUser() user: any,
  ) {
    return this.marketplaceService.purchaseLicense(
      user.id,
      body.itemId,
      body.itemType,
      body.licenseType as any,
      body.paymentMethod,
    );
  }

  @ApiBearerAuth()
  @Post('payment/intent')
  @ApiOperation({ summary: '创建支付意图' })
  @ApiResponse({ status: 201, description: '创建成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  createPaymentIntent(
    @Body() body: {
      amount: number;
      currency?: string;
      metadata?: any;
    },
  ) {
    return this.paymentService.createPaymentIntent(
      body.amount,
      body.currency,
      body.metadata,
    );
  }

  @ApiBearerAuth()
  @Get('licenses')
  @ApiOperation({ summary: '获取我的许可证' })
  @ApiResponse({ status: 200, description: '获取成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  getUserLicenses(
    @CurrentUser() user: any,
    @Query() pagination: PaginationDto,
  ) {
    return this.licenseService.getUserLicenses(user.id, pagination);
  }

  @ApiBearerAuth()
  @Get('licenses/:id/usage')
  @ApiOperation({ summary: '获取许可证使用情况' })
  @ApiResponse({ status: 200, description: '获取成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  getLicenseUsage(@Param('id') id: string) {
    return this.licenseService.getLicenseUsage(id);
  }

  @ApiBearerAuth()
  @Delete('licenses/:id')
  @ApiOperation({ summary: '撤销许可证' })
  @ApiResponse({ status: 200, description: '撤销成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  revokeLicense(@Param('id') id: string, @CurrentUser() user: any) {
    return this.licenseService.revokeLicense(id, user.id);
  }

  @ApiBearerAuth()
  @Get('earnings')
  @ApiOperation({ summary: '获取收益详情' })
  @ApiResponse({ status: 200, description: '获取成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  getEarnings(@CurrentUser() user: any, @Query() pagination: PaginationDto) {
    return this.marketplaceService.getCreatorEarnings(user.id, pagination);
  }

  @ApiBearerAuth()
  @Get('revenue/report')
  @ApiOperation({ summary: '生成收益报告' })
  @ApiResponse({ status: 200, description: '生成成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  generateRevenueReport(
    @CurrentUser() user: any,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate) : new Date();

    return this.revenueService.generateRevenueReport(user.id, { start, end });
  }

  @ApiBearerAuth()
  @Post('payout/setup')
  @ApiOperation({ summary: '设置收款账户' })
  @ApiResponse({ status: 201, description: '设置成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  setupPayoutAccount(
    @Body() body: {
      email: string;
      country: string;
      businessType?: string;
    },
    @CurrentUser() user: any,
  ) {
    return this.paymentService.createConnectedAccount(user.id, body);
  }
}