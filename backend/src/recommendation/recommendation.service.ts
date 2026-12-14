import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import {
  PreferenceVectorizer,
  type PreferenceInput,
} from "./preference-vectorizer.js";
import { cosineSimilarity } from "./cosine-similarity.js";
import { DISH_INCLUDE } from "./dish-with-relations.js";
import { VectorCacheService } from "./vector-cache.service.js";

export interface DishRecommendation {
  id: string;
  name: string;
  description: string | null;
  price: number;
  restaurant: { id: string; name: string; cuisine: string; priceRange: number };
  tags: string[];
  score: number; // cosine similarity, 0..1
  source: "personalized" | "top-rated"; // the Bayesian average divided by 5 for top-rated
}

export interface SimilarFriend {
  id: string;
  username: string;
  score: number;
}

export interface ValidFriend {
  id: string;
  username: string;
  preference: PreferenceInput;
}

// Weight of the prior in the Bayesian average: a dish needs about this many
// reviews before its own average counts as much as the global mean.
const COLD_START_PRIOR_WEIGHT = 3;

@Injectable()
export class RecommendationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vectorCache: VectorCacheService,
  ) {}

  /** Dishes ranked by cosine similarity to the user's preference vector */
  async getDishRecommendations(
    userId: string,
    limit = 10,
  ): Promise<DishRecommendation[]> {
    const preference = await this.prisma.preference.findUnique({
      where: { userId },
    });
    // Cold Start: no preferences to compare, fall back to the best-rated dishes
    if (!preference) return this.getTopRatedDishes(userId, limit);

    const userVector = this.getPreferenceVector(userId, preference);
    const reviewedIds = new Set(await this.getReviewedDishIds(userId));

    let catalog = this.vectorCache.getCatalog();

    if (!catalog) {
      const dishes = await this.prisma.dish.findMany({
        include: DISH_INCLUDE,
      });
      catalog = dishes.map((dish) => ({
        dish,
        vector: PreferenceVectorizer.toDishVector({
          cuisine: dish.restaurant.cuisine,
          priceRange: dish.restaurant.priceRange,
          tags: dish.tags,
        }),
      }));
      this.vectorCache.setCatalog(catalog);
    }

    const friends = await this.getValidFriends(userId);
    const reviewsByDish = await this.getFriendReviewsByDish(
      friends.map((friend) => friend.id),
    );

    const friendSimilarityById = new Map(
      friends.map((friend) => [
        friend.id,
        Math.max(
          0,
          cosineSimilarity(
            userVector,
            this.getPreferenceVector(friend.id, friend.preference),
          ),
        ),
      ]),
    );

    return (
      catalog
        .filter(({ dish }) => !reviewedIds.has(dish.id))
        .map(({ dish, vector }) => {
          const personalScore = cosineSimilarity(userVector, vector);
          const friendReviews = reviewsByDish.get(dish.id) ?? [];

          let weightedRatings = 0;
          let totalWeight = 0;

          for (const review of friendReviews) {
            const weight = friendSimilarityById.get(review.authorId) ?? 0;
            weightedRatings += (review.rating / 5) * weight;
            totalWeight += weight;
          }

          const finalScore =
            totalWeight === 0
              ? personalScore
              : 0.7 * personalScore + 0.3 * (weightedRatings / totalWeight);

          return this.toRecommendation(dish, finalScore, "personalized");
        })
        .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
        .slice(0, limit)
    );
  }

  /** Cold start: best-rated dishes overall, ranked by Bayesian average */
  private async getTopRatedDishes(
    userId: string,
    limit: number,
  ): Promise<DishRecommendation[]> {
    const reviewedIds = await this.getReviewedDishIds(userId);

    const [overall, perDish] = await Promise.all([
      this.prisma.review.aggregate({ _avg: { rating: true } }),
      this.prisma.review.groupBy({
        by: ["dishId"],
        where: { dishId: { notIn: reviewedIds } },
        _avg: { rating: true },
        _count: { rating: true },
      }),
    ]);

    // Nothing reviewed yet: there is no evidence to rank by
    const globalMean = overall._avg.rating;
    if (globalMean === null || perDish.length === 0) {
      const fallbackDishes = await this.prisma.dish.findMany({
        where: { id: { notIn: reviewedIds } },
        take: limit,
        include: DISH_INCLUDE,
      });
      return fallbackDishes.map((dish) =>
        this.toRecommendation(dish, 0.5, "top-rated"),
      );
    }

    const m = COLD_START_PRIOR_WEIGHT;
    const ranked = perDish
      .map((row) => {
        const v = row._count.rating;
        const avg = row._avg.rating ?? globalMean;
        return {
          dishId: row.dishId,
          reviews: v,
          bayes: (v / (v + m)) * avg + (m / (v + m)) * globalMean,
        };
      })
      .sort((a, b) => b.bayes - a.bayes || b.reviews - a.reviews)
      .slice(0, limit);

    const dishes = await this.prisma.dish.findMany({
      where: { id: { in: ranked.map((r) => r.dishId) } },
      include: DISH_INCLUDE,
    });
    const byId = new Map(dishes.map((d) => [d.id, d]));

    // Keep the ranking order; ratings are 1-5, so dividing by 5 gives a 0..1 score.
    return ranked.flatMap(({ dishId, bayes }) => {
      const dish = byId.get(dishId);
      return dish ? [this.toRecommendation(dish, bayes / 5, "top-rated")] : [];
    });
  }

  /** Valid friends for recommendations: accepted friendship, preference, and no block in either direction. */
  async getValidFriends(userId: string): Promise<ValidFriend[]> {
    const [friendships, blocks] = await Promise.all([
      this.prisma.friendship.findMany({
        where: {
          status: "ACCEPTED",
          OR: [{ senderId: userId }, { receiverId: userId }],
        },
        select: { senderId: true, receiverId: true },
      }),
      this.prisma.block.findMany({
        where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
        select: { blockerId: true, blockedId: true },
      }),
    ]);

    // A friendship is stored in one direction: take whichever side is not the user
    const blockedIds = new Set(
      blocks.map((b) => (b.blockerId === userId ? b.blockedId : b.blockerId)),
    );
    const friendIds = [
      ...new Set(
        friendships
          .map((f) => (f.senderId === userId ? f.receiverId : f.senderId))
          .filter((id) => id !== userId && !blockedIds.has(id)),
      ),
    ];

    if (friendIds.length === 0) return [];

    const friends = await this.prisma.user.findMany({
      where: { id: { in: friendIds }, preference: { isNot: null } },
      select: { id: true, username: true, preference: true },
    });

    return friends.flatMap((friend) =>
      friend.preference
        ? [
            {
              id: friend.id,
              username: friend.username,
              preference: friend.preference,
            },
          ]
        : [],
    );
  }

  /**  */
  private async getFriendReviewsByDish(
    friendIds: string[],
  ): Promise<Map<string, { authorId: string; rating: number }[]>> {
    if (friendIds.length === 0) return new Map();

    const reviews = await this.prisma.review.findMany({
      where: { authorId: { in: friendIds } },
      select: { dishId: true, authorId: true, rating: true },
    });

    const byDish = new Map<string, { authorId: string; rating: number }[]>();

    for (const review of reviews) {
      const dishReviews = byDish.get(review.dishId) ?? [];
      dishReviews.push({ authorId: review.authorId, rating: review.rating });
      byDish.set(review.dishId, dishReviews);
    }

    return byDish;
  }

  /** Accepted friends ranked by taste similarity (blocked users and users without preferences excluded). */
  async getSimilarFriends(userId: string, limit = 5): Promise<SimilarFriend[]> {
    const preference = await this.prisma.preference.findUnique({
      where: { userId },
    });
    if (!preference) return [];

    const userVector = this.getPreferenceVector(userId, preference);
    const friends = await this.getValidFriends(userId);

    return friends
      .map((friend) => {
        const vector = this.getPreferenceVector(friend.id, friend.preference);
        return {
          id: friend.id,
          username: friend.username,
          score: Number(cosineSimilarity(userVector, vector).toFixed(4)),
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  private getPreferenceVector(
    userId: string,
    preference: PreferenceInput,
  ): number[] {
    const cached = this.vectorCache.getUserVector(userId);
    if (cached) return cached;

    const vector = PreferenceVectorizer.toVector(preference);
    this.vectorCache.setUserVector(userId, vector);
    return vector;
  }

  // Never recommend a dish the user already reviewed
  private async getReviewedDishIds(userId: string): Promise<string[]> {
    const reviewed = await this.prisma.review.findMany({
      where: { authorId: userId },
      select: { dishId: true },
    });
    return reviewed.map((r) => r.dishId);
  }

  private toRecommendation(
    dish: {
      id: string;
      name: string;
      description: string | null;
      price: number;
      restaurant: {
        id: string;
        name: string;
        cuisine: string;
        priceRange: number;
      };
      tags: { name: string }[];
    },
    score: number,
    source: DishRecommendation["source"],
  ): DishRecommendation {
    return {
      id: dish.id,
      name: dish.name,
      description: dish.description,
      price: dish.price,
      restaurant: dish.restaurant,
      tags: dish.tags.map((t) => t.name),
      score: Number(score.toFixed(4)),
      source,
    };
  }
}
