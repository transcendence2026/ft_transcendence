import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateReviewDto } from './dto/create-review.dto.js';
import { UpdateReviewDto } from './dto/update-review.dto.js';

const reviewInclude = {
  author: { select: { id: true, username: true } },
  dish: { select: { id: true, name: true, restaurant: { select: { id: true, name: true } } } },
};

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  findAll(dishId?: string) {
    return this.prisma.review.findMany({
      where: dishId ? { dishId } : undefined,
      include: reviewInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const review = await this.prisma.review.findUnique({ where: { id }, include: reviewInclude });
    if (!review) throw new NotFoundException('Review not found');
    return review;
  }

  async create(authorId: string, dto: CreateReviewDto) {
    try {
      const review = await this.prisma.review.create({
        data: { authorId, dishId: dto.dishId, rating: dto.rating, comment: dto.comment },
        include: reviewInclude,
      });
      await this.notifyFriends(
        authorId,
        review.id,
        review.dish.restaurant.id,
        'review_created',
        `Your friend reviewed ${review.dish.name}.`,
      );
      return review;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('You have already reviewed this dish');
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new NotFoundException('Dish not found');
      }
      throw error;
    }
  }

  async update(id: string, authorId: string, dto: UpdateReviewDto) {
    await this.assertOwner(id, authorId);
    const review = await this.prisma.review.update({ where: { id }, data: dto, include: reviewInclude });
    await this.notifyFriends(
      authorId,
      review.id,
      review.dish.restaurant.id,
      'review_updated',
      `Your friend updated their review of ${review.dish.name}.`,
    );
    return review;
  }

  async remove(id: string, authorId: string) {
    await this.assertOwner(id, authorId);
    const review = await this.prisma.review.findUnique({
      where: { id },
      include: { dish: { select: { name: true, restaurantId: true } } },
    });
    if (!review) throw new NotFoundException('Review not found');
    const deleted = await this.prisma.review.delete({ where: { id } });
    await this.notifyFriends(
      authorId,
      id,
      review.dish.restaurantId,
      'review_deleted',
      `Your friend deleted their review of ${review.dish.name}.`,
    );
    return deleted;
  }

  private async notifyFriends(
    authorId: string,
    reviewId: string,
    restaurantId: string,
    type: string,
    message: string,
  ) {
    const friendships = await this.prisma.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ senderId: authorId }, { receiverId: authorId }],
      },
      select: { senderId: true, receiverId: true },
    });

    for (const friendship of friendships) {
      const receiverId = friendship.senderId === authorId
        ? friendship.receiverId
        : friendship.senderId;
      await this.eventEmitter.emitAsync('notification.create', {
        senderId: authorId,
        receiverId,
        type,
        message,
        requestId: reviewId,
        resourceId: restaurantId,
      });
    }
  }

  private async assertOwner(id: string, authorId: string) {
    const review = await this.prisma.review.findUnique({ where: { id }, select: { authorId: true } });
    if (!review) throw new NotFoundException('Review not found');
    if (review.authorId !== authorId) throw new ForbiddenException('You can only edit your own reviews');
  }
}
