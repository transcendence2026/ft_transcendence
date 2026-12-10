import { BadRequestException } from "@nestjs/common";
import { jest } from "@jest/globals";
import { PrismaService } from "../prisma/prisma.service.js";
import { UpdatePreferencesDto } from "./dto/update-preferences.dto.js";
import {
  PreferencesService,
  type UserPreferences,
} from "./preferences.service.js";
import { VectorCacheService } from "./vector-cache.service.js";

const preferences: UserPreferences = {
  favoriteCuisines: ["ITALIAN"],
  spicyLevel: 3,
  preferredPriceMin: 2,
  preferredPriceMax: 4,
};

describe("PreferencesService", () => {
  const findUnique =
    jest.fn<(...args: unknown[]) => Promise<UserPreferences | null>>();
  const upsert = jest.fn<(...args: unknown[]) => Promise<UserPreferences>>();
  const invalidateUser = jest.fn<(userId: string) => void>();

  const service = new PreferencesService(
    {
      preference: { findUnique, upsert },
    } as unknown as PrismaService,
    { invalidateUser } as unknown as VectorCacheService,
  );

  beforeEach(() => {
    findUnique.mockReset();
    upsert.mockReset();
    invalidateUser.mockReset();
  });

  it("returns defaults when the user has not saved preferences yet", async () => {
    findUnique.mockResolvedValue(null);

    await expect(service.getPreferences("user-1")).resolves.toEqual({
      favoriteCuisines: [],
      spicyLevel: 2,
      preferredPriceMin: 1,
      preferredPriceMax: 4,
    });
  });

  it("upserts preferences and invalidates the user vector after saving", async () => {
    upsert.mockResolvedValue(preferences);

    await expect(
      service.updatePreferences("user-1", preferences as UpdatePreferencesDto),
    ).resolves.toEqual(preferences);

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1" },
        create: { userId: "user-1", ...preferences },
        update: preferences,
      }),
    );
    expect(invalidateUser).toHaveBeenCalledWith("user-1");
  });

  it("rejects an invalid price range without writing or invalidating", async () => {
    const invalidPreferences = {
      ...preferences,
      preferredPriceMin: 4,
      preferredPriceMax: 2,
    };

    await expect(
      service.updatePreferences(
        "user-1",
        invalidPreferences as UpdatePreferencesDto,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(upsert).not.toHaveBeenCalled();
    expect(invalidateUser).not.toHaveBeenCalled();
  });
});
