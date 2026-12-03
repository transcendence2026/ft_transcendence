import { BadRequestException, Injectable } from "@nestjs/common";
import { Cuisine } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service.js";
import { VectorCacheService } from "./vector-cache.service.js";
import { UpdatePreferencesDto } from "./dto/update-preferences.dto.js";

export interface UserPreferences {
  favoriteCuisines: Cuisine[];
  spicyLevel: number;
  preferredPriceMin: number;
  preferredPriceMax: number;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  favoriteCuisines: [],
  spicyLevel: 2,
  preferredPriceMin: 1,
  preferredPriceMax: 4,
};

const PREFERENCE_SELECT = {
  favoriteCuisines: true,
  spicyLevel: true,
  preferredPriceMin: true,
  preferredPriceMax: true,
} as const;

@Injectable()
export class PreferencesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vectorCache: VectorCacheService,
  ) {}

  async getPreferences(userId: string): Promise<UserPreferences> {
    const preference = await this.prisma.preference.findUnique({
      where: { userId },
      select: PREFERENCE_SELECT,
    });

    return preference ?? DEFAULT_PREFERENCES;
  }

  async updatePreferences(
    userId: string,
    preferences: UpdatePreferencesDto,
  ): Promise<UserPreferences> {
    if (preferences.preferredPriceMin > preferences.preferredPriceMax) {
      throw new BadRequestException(
        "Minimum preferred price cannot exceed maximum preferred price",
      );
    }

    const updated = await this.prisma.preference.upsert({
      where: { userId },
      create: { userId, ...preferences },
      update: preferences,
      select: PREFERENCE_SELECT,
    });

    this.vectorCache.invalidateUser(userId);
    return updated;
  }
}
