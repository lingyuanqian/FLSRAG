import { Module } from '@nestjs/common';

import { RecommendationsService } from './recommendations.service';
import { RecommendationsController } from './recommendations.controller';
import { VectorSearchService } from './services/vector-search.service';
import { CollaborativeFilteringService } from './services/collaborative-filtering.service';
import { ContentBasedService } from './services/content-based.service';
import { RecommendationEngineService } from './services/recommendation-engine.service';

@Module({
  controllers: [RecommendationsController],
  providers: [
    RecommendationsService,
    VectorSearchService,
    CollaborativeFilteringService,
    ContentBasedService,
    RecommendationEngineService,
  ],
  exports: [RecommendationsService],
})
export class RecommendationsModule {}