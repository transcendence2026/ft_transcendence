jest.mock("@nestjs/common", () => ({
  Injectable: () => () => undefined,
}));
jest.mock("../prisma/prisma.service", () => ({
  PrismaService: class {},
}));

import { afterEach, jest } from "@jest/globals";
import { RecommendationService } from "./recommendation.service.js";
import {
  PreferenceVectorizer,
  type PreferenceInput,
} from "./preference-vectorizer.js";
import { VectorCacheService } from "./vector-cache.service.js";
import { cosineSimilarity } from "./cosine-similarity.js";

type MockDish = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  restaurant: { id: string; name: string; cuisine: string; priceRange: number };
  tags: { name: string }[];
};

function asyncMock<T>() {
  return jest.fn<(...args: unknown[]) => Promise<T>>();
}

// Minimal PrismaService mock: only the calls the service makes
function createPrismaMock() {
  return {
    preference: { findUnique: asyncMock<typeof userPref | null>() },
    review: {
      findMany: asyncMock<
        { dishId: string; authorId?: string; rating?: number }[]
      >(),
      groupBy:
        asyncMock<
          {
            dishId: string;
            _avg: { rating: number | null };
            _count: { rating: number };
          }[]
        >(),
      aggregate: asyncMock<{ _avg: { rating: number | null } }>(),
    },
    dish: { findMany: asyncMock<MockDish[]>() },
    friendship: {
      findMany: asyncMock<{ senderId: string; receiverId: string }[]>(),
    },
    block: {
      findMany: asyncMock<{ blockerId: string; blockedId: string }[]>(),
    },
    user: {
      findMany:
        asyncMock<
          { id: string; username: string; preference: typeof userPref | null }[]
        >(),
    },
  };
}

// User likes ITALIAN, mild spice (spicyLevel 1 -> 0), price range 2-3
const userPref: PreferenceInput = {
  favoriteCuisines: ["ITALIAN"],
  spicyLevel: 1,
  preferredPriceMin: 2,
  preferredPriceMax: 3,
};

function makeDish(
  id: string,
  cuisine: string,
  priceRange: number,
  spicy = false,
) {
  return {
    id,
    name: `Dish ${id}`,
    description: null,
    price: 10,
    restaurant: {
      id: `r-${id}`,
      name: `Restaurant ${id}`,
      cuisine,
      priceRange,
    },
    tags: spicy ? [{ name: "Spicy" }] : [],
  };
}

describe("RecommendationService", () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: RecommendationService;
  let cache: VectorCacheService;

  beforeEach(() => {
    prisma = createPrismaMock();
    cache = new VectorCacheService();
    service = new RecommendationService(prisma as any, cache);
    prisma.preference.findUnique.mockResolvedValue(userPref);
    prisma.review.findMany.mockResolvedValue([]);
    prisma.review.groupBy.mockResolvedValue([]);
    prisma.review.aggregate.mockResolvedValue({ _avg: { rating: null } });
    prisma.dish.findMany.mockResolvedValue([]);
    prisma.friendship.findMany.mockResolvedValue([]);
    prisma.block.findMany.mockResolvedValue([]);
    prisma.user.findMany.mockResolvedValue([]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("getDishRecommendations", () => {
    it("returns top-rated or fallback dishes when the user has no preference", async () => {
      jest.spyOn(prisma.preference, "findUnique").mockResolvedValue(null);
      jest
        .spyOn(prisma.review, "aggregate")
        .mockResolvedValue({ _avg: { rating: 5 } });
      jest.spyOn(prisma.review, "groupBy").mockResolvedValue([]);
      jest
        .spyOn(prisma.dish, "findMany")
        .mockResolvedValue([
          {
            id: "d1",
            name: "Dish 1",
            description: null,
            price: 10,
            restaurant: {
              id: "r1",
              name: "Rest 1",
              cuisine: "ITALIAN",
              priceRange: 2,
            },
            tags: [],
          },
        ]);

      const result = await service.getDishRecommendations("u1", 1);

      expect(result.length).toBeGreaterThan(0);
      expect(prisma.dish.findMany).toHaveBeenCalled();
    });

    it("boosts a dish rated highly by a similar friend", async () => {
      prisma.dish.findMany.mockResolvedValue([
        makeDish("d1", "ITALIAN", 2),
      ]);
      prisma.friendship.findMany.mockResolvedValue([
        { senderId: "u1", receiverId: "f1" },
      ]);
      prisma.block.findMany.mockResolvedValue([]);
      prisma.user.findMany.mockResolvedValue([
        { id: "f1", username: "friend", preference: { ...userPref } },
      ]);
      prisma.review.findMany
        .mockResolvedValueOnce([]) // The current user's reviewed dishes
        .mockResolvedValueOnce([
          { dishId: "d1", authorId: "f1", rating: 5 },
        ]); // The friend's reviews

      const [recommendation] = await service.getDishRecommendations("u1");

      const personalScore = cosineSimilarity(
        PreferenceVectorizer.toVector(userPref),
        PreferenceVectorizer.toDishVector({
          cuisine: "ITALIAN",
          priceRange: 2,
          tags: [],
        }),
      );

      expect(recommendation.score).toBeCloseTo(
        0.7 * personalScore + 0.3,
      );
    });

    it("ranks dishes by similarity, highest first", async () => {
      prisma.dish.findMany.mockResolvedValue([
        makeDish("mexican-spicy", "MEXICAN", 1, true),
        makeDish("italian", "ITALIAN", 2),
        makeDish("japanese", "JAPANESE", 4),
      ]);

      const result = await service.getDishRecommendations("u1");

      expect(result.map((r) => r.id)).toEqual([
        "italian",
        "japanese",
        "mexican-spicy",
      ]);
      expect(result[0].score).toBeGreaterThan(result[1].score);
      expect(result[1].score).toBeGreaterThan(result[2].score);
      expect(result[2].score).toBe(0);
    });

    it("keeps every score within [0, 1]", async () => {
      prisma.dish.findMany.mockResolvedValue([
        makeDish("a", "ITALIAN", 2),
        makeDish("b", "KOREAN", 3, true),
      ]);

      const result = await service.getDishRecommendations("u1");

      for (const r of result) {
        expect(r.score).toBeGreaterThanOrEqual(0);
        expect(r.score).toBeLessThanOrEqual(1);
      }
    });

    it("excludes dishes the user already reviewed", async () => {
      prisma.review.findMany.mockResolvedValue([
        { dishId: "d1" },
        { dishId: "d2" },
      ]);
      prisma.dish.findMany.mockResolvedValue([
        makeDish("d1", "ITALIAN", 2),
        makeDish("d2", "ITALIAN", 2),
        makeDish("d3", "ITALIAN", 2),
      ]);

      const result = await service.getDishRecommendations("u1");

      expect(prisma.review.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { authorId: "u1" } }),
      );
      expect(result.map((r) => r.id)).not.toContain("d1");
      expect(result.map((r) => r.id)).not.toContain("d2");
      expect(result.map((r) => r.id)).toContain("d3");
    });

    it("respects the limit", async () => {
      prisma.dish.findMany.mockResolvedValue(
        ["a", "b", "c", "d"].map((id) => makeDish(id, "ITALIAN", 2)),
      );

      const result = await service.getDishRecommendations("u1", 2);

      expect(result).toHaveLength(2);
    });

    it("weights friend ratings by taste similarity", async () => {
      const differentPreferences: PreferenceInput = {
        ...userPref,
        favoriteCuisines: ["KOREAN"],
      };

      prisma.dish.findMany.mockResolvedValue([
        makeDish("d1", "ITALIAN", 2),
      ]);
      prisma.friendship.findMany.mockResolvedValue([
        { senderId: "u1", receiverId: "f1" },
        { senderId: "u1", receiverId: "f2" },
      ]);
      prisma.block.findMany.mockResolvedValue([]);
      prisma.user.findMany.mockResolvedValue([
        { id: "f1", username: "similar", preference: userPref },
        { id: "f2", username: "different", preference: differentPreferences },
      ]);
      prisma.review.findMany
        .mockResolvedValueOnce([]) // User's reviewed dishes
        .mockResolvedValueOnce([
          { dishId: "d1", authorId: "f1", rating: 5 },
          { dishId: "d1", authorId: "f2", rating: 1 },
        ]);

      const [recommendation] = await service.getDishRecommendations("u1");

      const userVector = PreferenceVectorizer.toVector(userPref);
      const similarFriendWeight = cosineSimilarity(
        userVector,
        PreferenceVectorizer.toVector(userPref),
      );
      const differentFriendWeight = cosineSimilarity(
        userVector,
        PreferenceVectorizer.toVector(differentPreferences),
      );
      const personalScore = cosineSimilarity(
        userVector,
        PreferenceVectorizer.toDishVector({
          cuisine: "ITALIAN",
          priceRange: 2,
          tags: [],
        }),
      );
      const expectedFriendScore =
        (similarFriendWeight + (1 / 5) * differentFriendWeight) /
        (similarFriendWeight + differentFriendWeight);

      expect(differentFriendWeight).toBeLessThan(similarFriendWeight);
      expect(recommendation.score).toBeCloseTo(
        0.7 * personalScore + 0.3 * expectedFriendScore,
      );
    });

    it("does not use reviews from a blocked friend", async () => {
      prisma.dish.findMany.mockResolvedValue([
        makeDish("d1", "ITALIAN", 2),
      ]);
      prisma.friendship.findMany.mockResolvedValue([
        { senderId: "u1", receiverId: "f1" },
      ]);
      prisma.block.findMany.mockResolvedValue([
        { blockerId: "u1", blockedId: "f1" },
      ]);
      prisma.user.findMany.mockResolvedValue([
        { id: "f1", username: "friend", preference: { ...userPref } },
      ]);
      prisma.review.findMany
        .mockResolvedValueOnce([]) // User's reviewed dishes
        .mockResolvedValueOnce([
          { dishId: "d1", authorId: "f1", rating: 5 },
        ]); // Blocked friend's review

      const [recommendation] = await service.getDishRecommendations("u1");

      const personalScore = cosineSimilarity(
        PreferenceVectorizer.toVector(userPref),
        PreferenceVectorizer.toDishVector({
          cuisine: "ITALIAN",
          priceRange: 2,
          tags: [],
        }),
      );

      expect(recommendation.score).toBeCloseTo(personalScore);
      expect(prisma.review.findMany).toHaveBeenCalledTimes(1);
    });

    it("maps tags to plain names and keeps the restaurant info", async () => {
      prisma.dish.findMany.mockResolvedValue([
        makeDish("x", "ITALIAN", 2, true),
      ]);

      const [rec] = await service.getDishRecommendations("u1");

      expect(rec.tags).toEqual(["Spicy"]);
      expect(rec.restaurant).toEqual({
        id: "r-x",
        name: "Restaurant x",
        cuisine: "ITALIAN",
        priceRange: 2,
      });
      expect(rec.source).toBe("personalized");
    });

    it("loads the catalog once for consecutive requests", async () => {
      await service.getDishRecommendations("u1");
      await service.getDishRecommendations("u1");
      expect(prisma.dish.findMany).toHaveBeenCalledTimes(1);
    });

    it("reuses the cached user vector until it is invalidated", async () => {
      const vectorize = jest.spyOn(PreferenceVectorizer, "toVector");

      await service.getDishRecommendations("u1");
      await service.getDishRecommendations("u1");
      expect(vectorize).toHaveBeenCalledTimes(1);

      cache.invalidateUser("u1");
      await service.getDishRecommendations("u1");
      expect(vectorize).toHaveBeenCalledTimes(2);
    });

    it("reloads the catalog after invalidation", async () => {
      await service.getDishRecommendations("u1");
      cache.invalidateCatalog();
      await service.getDishRecommendations("u1");
      expect(prisma.dish.findMany).toHaveBeenCalledTimes(2);
    });
  });

  describe("cold start (no preference)", () => {
    beforeEach(() => {
      prisma.preference.findUnique.mockResolvedValue(null);
    });

    it("ranks by Bayesian average, not by the raw average", async () => {
      prisma.review.aggregate.mockResolvedValue({ _avg: { rating: 3.5 } });
      prisma.review.groupBy.mockResolvedValue([
        { dishId: "lucky", _avg: { rating: 5 }, _count: { rating: 1 } }, // one 5-star review
        { dishId: "solid", _avg: { rating: 4.5 }, _count: { rating: 10 } }, // many good reviews
      ]);
      prisma.dish.findMany.mockResolvedValue([
        makeDish("lucky", "ITALIAN", 2),
        makeDish("solid", "JAPANESE", 3),
      ]);

      const result = await service.getDishRecommendations("u1");

      expect(result.map((r) => r.id)).toEqual(["solid", "lucky"]);
      expect(result.every((r) => r.source === "top-rated")).toBe(true);
      for (const r of result) {
        expect(r.score).toBeGreaterThan(0);
        expect(r.score).toBeLessThanOrEqual(1);
      }
    });

    it("respect the limit", async () => {
      prisma.review.aggregate.mockResolvedValue({ _avg: { rating: 3 } });
      prisma.review.groupBy.mockResolvedValue(
        ["a", "b", "c"].map((id) => ({
          dishId: id,
          _avg: { rating: 4 },
          _count: { rating: 2 },
        })),
      );
      prisma.dish.findMany.mockResolvedValue(
        ["a", "b", "c"].map((id) => makeDish(id, "ITALIAN", 2)),
      );

      expect(await service.getDishRecommendations("u1", 2)).toHaveLength(2);
    });
  });

  describe("getValidFriends", () => {
    it("returns only unique accepted friends with preferences and no block", async () => {
      prisma.friendship.findMany.mockResolvedValue([
        { senderId: "u1", receiverId: "f1" },
        { senderId: "f1", receiverId: "u1" },
        { senderId: "u1", receiverId: "f2" },
        { senderId: "u1", receiverId: "u1" },
      ]);
      prisma.block.findMany.mockResolvedValue([
        { blockerId: "u1", blockedId: "f2" },
      ]);
      prisma.user.findMany.mockResolvedValue([
        { id: "f1", username: "friend", preference: userPref },
      ]);

      const result = await service.getValidFriends("u1");

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: { in: ["f1"] } }),
        }),
      );
      expect(result).toEqual([
        { id: "f1", username: "friend", preference: userPref },
      ]);
    });

    it("does not include users with no preference", async () => {
      prisma.friendship.findMany.mockResolvedValue([
        { senderId: "u1", receiverId: "f1" },
      ]);
      prisma.block.findMany.mockResolvedValue([]);
      prisma.user.findMany.mockResolvedValue([
        { id: "f1", username: "friend", preference: null },
      ]);

      expect(await service.getValidFriends("u1")).toEqual([]);
    });
  });

  describe("getSimilarFriends", () => {
    it("returns [] when the user has no preference", async () => {
      prisma.preference.findUnique.mockResolvedValue(null);

      expect(await service.getSimilarFriends("u1")).toEqual([]);
      expect(prisma.friendship.findMany).not.toHaveBeenCalled();
    });

    it("only asks for ACCEPTED friendships", async () => {
      await service.getSimilarFriends("u1");

      expect(prisma.friendship.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: "ACCEPTED" }),
        }),
      );
    });

    it("reads friendships in both directions and drops blocked users", async () => {
      prisma.friendship.findMany.mockResolvedValue([
        { senderId: "u1", receiverId: "f1" }, // user is sender
        { senderId: "f2", receiverId: "u1" }, // user is the receiver
        { senderId: "u1", receiverId: "f3" }, // f3 is blocked below
      ]);
      prisma.block.findMany.mockResolvedValue([
        { blockerId: "f3", blockedId: "u1" },
      ]);

      await service.getSimilarFriends("u1");

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: { in: ["f1", "f2"] } }),
        }),
      );
    });

    it("does not query users when every friend is blocked or there are none", async () => {
      await service.getSimilarFriends("u1");

      expect(prisma.user.findMany).not.toHaveBeenCalled();
    });

    it("ranks friends by taste similarity and skips friends without preference", async () => {
      prisma.friendship.findMany.mockResolvedValue([
        { senderId: "u1", receiverId: "same" },
        { senderId: "u1", receiverId: "other" },
        { senderId: "u1", receiverId: "empty" },
      ]);
      prisma.user.findMany.mockResolvedValue([
        {
          id: "other",
          username: "other",
          preference: { ...userPref, favoriteCuisines: ["KOREAN"] },
        },
        { id: "same", username: "same", preference: { ...userPref } },
        { id: "empty", username: "empty", preference: null },
      ]);

      const result = await service.getSimilarFriends("u1");

      expect(result.map((f) => f.id)).toEqual(["same", "other"]);
      expect(result[0].score).toBeCloseTo(1);
      expect(result[1].score).toBeLessThan(result[0].score);
      expect(result[0]).not.toHaveProperty("vector");
    });

    it("reuses cached vectors for the user and valid friends", async () => {
      prisma.friendship.findMany.mockResolvedValue([
        { senderId: "u1", receiverId: "f1" },
      ]);
      prisma.user.findMany.mockResolvedValue([
        { id: "f1", username: "friend", preference: { ...userPref } },
      ]);
      const vectorize = jest.spyOn(PreferenceVectorizer, "toVector");

      await service.getSimilarFriends("u1");
      await service.getSimilarFriends("u1");

      expect(vectorize).toHaveBeenCalledTimes(2);
    });

    it("respects the limit", async () => {
      prisma.friendship.findMany.mockResolvedValue([
        { senderId: "u1", receiverId: "a" },
        { senderId: "u1", receiverId: "b" },
      ]);
      prisma.user.findMany.mockResolvedValue([
        { id: "a", username: "a", preference: { ...userPref } },
        { id: "b", username: "b", preference: { ...userPref } },
      ]);

      expect(await service.getSimilarFriends("u1", 1)).toHaveLength(1);
    });
  });
});
