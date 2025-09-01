import { Module } from '@nestjs/common';

import { MarketplaceService } from './marketplace.service';
import { MarketplaceController } from './marketplace.controller';
import { PaymentService } from './services/payment.service';
import { LicenseService } from './services/license.service';
import { RevenueService } from './services/revenue.service';

@Module({
  controllers: [MarketplaceController],
  providers: [
    MarketplaceService,
    PaymentService,
    LicenseService,
    RevenueService,
  ],
  exports: [MarketplaceService, PaymentService, LicenseService],
})
export class MarketplaceModule {}