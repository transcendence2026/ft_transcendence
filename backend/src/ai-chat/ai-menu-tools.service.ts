import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

type MenuSort = 'lowest_price' | 'highest_average_rating' | 'most_reviewed';

type DishRecord = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  restaurant: { name: string };
  tags: { name: string }[];
};

type RatingRecord = {
  dishId: string;
  averageRating: number | null;
  reviewCount: number;
};

function getMenuSearchTerms(query: string): string[] {
  if (/\b(?:fish|seafood)\b/i.test(query)) {
    return [
      query,
      'fish',
      'seafood',
      'salmon',
      'tuna',
      'shrimp',
      'prawn',
      'cod',
      'trout',
      'anchovy',
      'sardine',
    ];
  }
  return [query];
}

@Injectable()
export class AiMenuToolsService {
  constructor(private readonly prisma: PrismaService) {}

  async searchMenu(query: string, limit: number) {
    return this.searchMenuByTerms(getMenuSearchTerms(query), limit);
  }

  async searchMenuByTag(tag: string, limit: number) {
    const dishes = await this.prisma.dish.findMany({
      where: {
        tags: { some: { name: { equals: tag, mode: 'insensitive' } } },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: limit,
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        restaurant: { select: { name: true } },
        tags: { select: { name: true } },
      },
    });

    return this.withRatings(dishes, 'menu_search');
  }

  private async searchMenuByTerms(queries: string[], limit: number) {
    const terms = [...new Set(queries.map((query) => query.trim()).filter(Boolean))];
    const dishes = await this.prisma.dish.findMany({
      where: {
        OR: terms.flatMap((term) => [
          { name: { contains: term, mode: 'insensitive' } },
          { description: { contains: term, mode: 'insensitive' } },
          { tags: { some: { name: { contains: term, mode: 'insensitive' } } } },
        ]),
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: limit,
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        restaurant: { select: { name: true } },
        tags: { select: { name: true } },
      },
    });

    return this.withRatings(dishes, 'menu_search');
  }

  async getCheapestDishes(limit: number) {
    const dishes = await this.prisma.dish.findMany({
      orderBy: [{ price: 'asc' }, { name: 'asc' }, { id: 'asc' }],
      take: limit,
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        restaurant: { select: { name: true } },
        tags: { select: { name: true } },
      },
    });

    return this.withRatings(dishes, 'lowest_price');
  }

  async getTopRatedDishes(limit: number) {
    const ratings = await this.prisma.review.groupBy({
      by: ['dishId'],
      _avg: { rating: true },
      _count: { rating: true },
      orderBy: [
        { _avg: { rating: 'desc' } },
        { _count: { rating: 'desc' } },
        { dishId: 'asc' },
      ],
      take: limit,
    });

    return this.withRanking(
      ratings.map((rating) => ({
        dishId: rating.dishId,
        averageRating: rating._avg.rating,
        reviewCount: rating._count.rating,
      })),
      'highest_average_rating',
    );
  }

  async getMostReviewedDishes(limit: number) {
    const ratings = await this.prisma.review.groupBy({
      by: ['dishId'],
      _avg: { rating: true },
      _count: { rating: true },
      orderBy: [
        { _count: { rating: 'desc' } },
        { _avg: { rating: 'desc' } },
        { dishId: 'asc' },
      ],
      take: limit,
    });

    return this.withRanking(
      ratings.map((rating) => ({
        dishId: rating.dishId,
        averageRating: rating._avg.rating,
        reviewCount: rating._count.rating,
      })),
      'most_reviewed',
    );
  }

  private async withRatings(dishes: DishRecord[], sort: MenuSort | 'menu_search') {
    const ratings = dishes.length
      ? await this.prisma.review.groupBy({
          by: ['dishId'],
          where: { dishId: { in: dishes.map((dish) => dish.id) } },
          _avg: { rating: true },
          _count: { rating: true },
        })
      : [];
    const ratingsByDishId = new Map(
      ratings.map((rating) => [
        rating.dishId,
        {
          dishId: rating.dishId,
          averageRating: rating._avg.rating,
          reviewCount: rating._count.rating,
        },
      ]),
    );

    return this.toResult(
      dishes.map((dish) => {
        const rating = ratingsByDishId.get(dish.id);
        return {
          ...dish,
          dishId: dish.id,
          averageRating: rating?.averageRating ?? null,
          reviewCount: rating?.reviewCount ?? 0,
        };
      }),
      sort,
    );
  }

  private async withRanking(ranking: RatingRecord[], sort: MenuSort) {
    const dishes = ranking.length
      ? await this.prisma.dish.findMany({
          where: { id: { in: ranking.map((item) => item.dishId) } },
          select: {
            id: true,
            name: true,
            description: true,
            price: true,
            restaurant: { select: { name: true } },
            tags: { select: { name: true } },
          },
        })
      : [];
    const dishesById = new Map(dishes.map((dish) => [dish.id, dish]));

    return this.toResult(
      ranking.flatMap((item) => {
        const dish = dishesById.get(item.dishId);
        return dish ? [{ ...dish, ...item }] : [];
      }),
      sort,
    );
  }

  private toResult(
    dishes: Array<DishRecord & RatingRecord>,
    sort: MenuSort | 'menu_search',
  ) {
    return {
      sort,
      currency: 'EUR',
      dishes: dishes.map((dish) => ({
        name: dish.name,
        description: dish.description,
        price: dish.price,
        restaurant: dish.restaurant.name,
        tags: dish.tags.map((tag) => tag.name),
        averageRating: dish.averageRating,
        reviewCount: dish.reviewCount,
      })),
    };
  }
}
