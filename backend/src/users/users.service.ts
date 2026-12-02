import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { join } from 'path';
import { unlink } from 'fs/promises';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto.js';

const DEFAULT_AVATARS = ['/imgPlaceholder1.png', '/imgPlaceholder2.png'];

function getDefaultAvatar(seedValue: string): string {
  const hash = seedValue
    .split('')
    .reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return DEFAULT_AVATARS[hash % DEFAULT_AVATARS.length];
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        status: true,
        createdAt: true,
        profile: { select: { avatarUrl: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async adminUpdateUser(targetId: string, data: AdminUpdateUserDto, actorId: string, actorRole: Role) {
    const target = await this.prisma.user.findUnique({ where: { id: targetId } });
    if (!target) throw new NotFoundException('User not found');

    if (data.role !== undefined) {
      if (actorRole !== Role.ADMIN) {
        throw new ForbiddenException('Only admins can change roles');
      }
      if (targetId === actorId && data.role !== Role.ADMIN) {
        throw new ForbiddenException('Admins cannot demote themselves');
      }
    }

    if (data.username) {
      const existingUser = await this.prisma.user.findFirst({
        where: { username: data.username, NOT: { id: targetId } },
      });
      if (existingUser) throw new ConflictException('Username already taken');
    }

    if (data.email) {
      const existingUser = await this.prisma.user.findFirst({
        where: { email: data.email, NOT: { id: targetId } },
      });
      if (existingUser) throw new ConflictException('Email already registered');
    }

    return this.prisma.user.update({
      where: { id: targetId },
      data: {
        username: data.username,
        email: data.email,
        role: data.role,
      },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        profile: { select: { avatarUrl: true, bio: true, firstName: true, lastName: true } },
      },
    });
  }

  async adminDeleteUser(targetId: string, actorId: string) {
    if (targetId === actorId) {
      throw new ForbiddenException('You cannot delete your own account via admin API');
    }
    const target = await this.prisma.user.findUnique({ where: { id: targetId }, select: { id: true, role: true } });
    if (!target) throw new NotFoundException('User not found');
    if (target.role === Role.ADMIN) {
      throw new ForbiddenException('Cannot delete another admin account');
    }
    await this.prisma.user.delete({ where: { id: targetId } });
    return { deleted: true, id: targetId };
  }

  async getProfile(userId: string, viewerId = userId) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        favoriteRestaurants: {
          include: {
            restaurant: true,
          },
        },
        reviews: {
          include: { dish: { include: { restaurant: true, tags: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!user) throw new NotFoundException('User not found');

    const relationship = userId === viewerId
      ? { status: 'SELF', requestId: null }
      : await this.prisma.friendship.findFirst({
        where: { OR: [{ senderId: viewerId, receiverId: userId }, { senderId: userId, receiverId: viewerId }] },
        select: { id: true, status: true, senderId: true },
      }).then((friendship) => {
        if (!friendship) return { status: 'NONE', requestId: null };
        if (friendship.status === 'PENDING') return { status: friendship.senderId === viewerId ? 'OUTGOING_PENDING' : 'INCOMING_PENDING', requestId: friendship.id };
        return { status: friendship.status, requestId: friendship.id };
      });

	  // Check blocks in both directions (whether I blocked them or they blocked me)
    let isBlockedByViewer = false;
    let isBlockedByTarget = false;

    if (userId !== viewerId) {
      const blocks = await this.prisma.block.findMany({
        where: {
          OR: [
            { blockerId: viewerId, blockedId: userId },
            { blockerId: userId, blockedId: viewerId },
          ],
        },
      });
      isBlockedByViewer = blocks.some((b) => b.blockerId === viewerId);
      isBlockedByTarget = blocks.some((b) => b.blockerId === userId);
    }

    // Privacy rule: If private (and we're not friends) OR there's a block between us
    const isSelf = userId === viewerId;
    const isFriend = relationship.status === 'ACCEPTED';
    const isRestricted = !isSelf && (isBlockedByViewer || isBlockedByTarget || (user.isPrivate && !isFriend));

    // CASE 1: Profile restricted by privacy or blocking
    if (isRestricted) {
      return {
        id: user.id,
        username: user.username,
        email: null,
        status: user.status,
        isPrivate: user.isPrivate,
        isBlocked: isBlockedByViewer,
        createdAt: user.createdAt,
        profile: {
          avatarUrl: user.profile?.avatarUrl ?? null,
          bio: null,
        },
        friendship: relationship,
        dishReviews: [],
        favoriteRestaurants: [],
        stats: null,
      };
    }
	// CASE 2: Public profile or own profile request (full return)
    return {
      id: user.id,
      username: user.username,
      email: isSelf ? user.email : null, // Only visible to the owner
      status: user.status,
	    isPrivate: user.isPrivate,
	    isBlocked: isBlockedByViewer,
      createdAt: user.createdAt,
      profile: user.profile,
      friendship: relationship,
      dishReviews: user.reviews.map((review) => ({
        id: review.id,
        name: review.dish.name,
        restaurantId: review.dish.restaurant.id,
        restaurant: review.dish.restaurant.name,
        cuisine: review.dish.restaurant.cuisine,
        rating: review.rating,
        comment: review.comment,
      })),
      favoriteRestaurants: user.favoriteRestaurants.map((favorite) => ({
        id: favorite.restaurant.id,
        name: favorite.restaurant.name,
        cuisine: favorite.restaurant.cuisine,
        priceRange: favorite.restaurant.priceRange,
      })),
      stats: {
        recipesRated: user.reviews.length,
        averageRecipeRating: user.reviews.length
          ? Number((user.reviews.reduce((total, review) => total + review.rating, 0) / user.reviews.length).toFixed(1))
          : 0,
        favoriteIngredients: Object.entries(user.reviews
          .flatMap((review) => review.dish.tags.map((tag) => tag.name).filter(Boolean))
          .reduce<Record<string, number>>((counts, ingredient) => {
            counts[ingredient] = (counts[ingredient] ?? 0) + 1;
            return counts;
          }, {}))
          .sort((first, second) => second[1] - first[1])
          .slice(0, 5)
          .map(([name]) => name),
      },
    };
  }

  async updateProfile(userId: string, data: UpdateProfileDto) {
    if (data.username) {
      const existingUser = await this.prisma.user.findFirst({
        where: { username: data.username, NOT: { id: userId } },
      });
      if (existingUser) throw new ConflictException('Username already taken');
    }

    if (data.email) {
      const existingUser = await this.prisma.user.findFirst({
        where: { email: data.email, NOT: { id: userId } },
      });
      if (existingUser) throw new ConflictException('Email already registered');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { username: data.username, email: data.email },
    });
    if (data.bio !== undefined) {
      await this.prisma.profile.upsert({
        where: { userId },
        create: { userId, bio: data.bio },
        update: { bio: data.bio },
      });
    }
    return this.getProfile(userId);
  }

  async updateAvatar(userId: string, avatarUrl: string) {
    // 1. Verify that the user exists in the database
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // 2. Update the avatarUrl property in the Profile or User
    // avatarUrl is stored in Profile
    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        profile: {
          upsert: {
            create: { avatarUrl },
            update: { avatarUrl },
          },
        },
      },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        status: true,
        isPrivate: true,
        isTwoFactorEnabled: true,
        createdAt: true,
        updatedAt: true,
        profile: true, // Includes the updated profile with the new avatarUrl
      },
    });

    return updatedUser;
  }

  async deleteAvatar(userId: string) {
    const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true },
    });

    if (!user) {
        throw new NotFoundException('User not found');
    }

    const currentAvatarUrl = user.profile?.avatarUrl;

    // Solo borramos el archivo si pertenece a /uploads/ (nunca los placeholders de public/)
    if (currentAvatarUrl && currentAvatarUrl.startsWith('/uploads/')) {
        const relativePath = currentAvatarUrl.replace(/^\/+/, '');
        const fullPath = join(process.cwd(), relativePath);
        await unlink(fullPath).catch(() => undefined);
    }

    const placeholderUrl = getDefaultAvatar(user.email || user.username);

    const updatedProfile = await this.prisma.profile.upsert({
        where: { userId: user.id },
        update: { avatarUrl: placeholderUrl },
        create: {
        userId: user.id,
        avatarUrl: placeholderUrl,
        },
    });

    return {
        url: placeholderUrl,
        profile: updatedProfile,
        user: {
        id: user.id,
        username: user.username,
        email: user.email,
        avatarUrl: updatedProfile.avatarUrl,
        profile: updatedProfile,
        },
    };
    }

  // Block module methods
  async getBlockedUsers(userId: string) {
    const blocks = await this.prisma.block.findMany({
      where: { blockerId: userId },
      include: {
        blocked: {
          select: {
            id: true,
            username: true,
            profile: {
              select: { avatarUrl: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return blocks.map((b: any) => ({
      blockId: b.id,
      user: {
        id: b.blocked.id,
        username: b.blocked.username,

        avatarUrl: b.blocked.profile?.avatarUrl ?? null,
      },
    }));
  }

  async blockUser(blockerId: string, blockedId: string) {
    if (blockerId === blockedId) {
      throw new BadRequestException('You cannot block yourself');
    }

    // 1. If already blocked, return success without failing with a 409
    const existing = await this.prisma.block.findUnique({
      where: {
        blockerId_blockedId: { blockerId, blockedId },
      },
    });

    if (existing) {
      return { message: 'Already blocked' };
    }
	// 2. If a friendship or pending request exists, delete it
    await this.prisma.friendship.deleteMany({
      where: {
        OR: [
          { senderId: blockerId, receiverId: blockedId },
          { senderId: blockedId, receiverId: blockerId },
        ],
      },
    });
	// 3. Create the record in the Block model
    return this.prisma.block.create({
      data: {
        blockerId,
        blockedId,
      },
    });
  }

  async unblockUser(blockerId: string, blockedId: string) {
    return this.prisma.block.deleteMany({
      where: {
        blockerId,
        blockedId,
      },
    });
  }
}