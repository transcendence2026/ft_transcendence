import { Module } from "@nestjs/common";
import { RatingAggregatorService } from "./rating-aggregator.js";
import { RecommendationController } from "./recommendation.controller.js";
import { RecommendationService } from "./recommendation.service.js";
import { PreferencesController } from "./preferences.controller.js";
import { PreferencesService } from "./preferences.service.js";
import { VectorCacheService } from "./vector-cache.service.js";

@Module({
  controllers: [RecommendationController, PreferencesController],
  // Providers available within this module
  providers: [
    RatingAggregatorService,
    RecommendationService,
    PreferencesService,
    VectorCacheService,
  ],
  // Export the service so other modules (e.g. a future RecommendationController can use it)
  exports: [
    RatingAggregatorService,
    RecommendationService,
    PreferencesService,
    VectorCacheService,
  ],
})
export class RecommendationModule {}
