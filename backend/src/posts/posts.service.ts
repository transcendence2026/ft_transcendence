import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePostDto } from './dto/create-post.dto.js';
import { UpdatePostDto } from './dto/update-post.dto.js';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { join } from 'path';
import { unlink } from 'fs/promises';

@Injectable()
export class PostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  findAll() {
    return this.prisma.post.findMany({
      include: { author: { select: { id: true, username: true } }, images: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findFeed(viewerId: string, cursor?: string, requestedLimit = 8, authorId?: string) {
    const limit = Math.min(Math.max(requestedLimit, 1), 20);
    const friendships = await this.prisma.friendship.findMany({
      where: { OR: [{ senderId: viewerId }, { receiverId: viewerId }] },
      select: { id: true, senderId: true, receiverId: true, status: true },
    });
    const acceptedFriendships = await this.prisma.friendship.findMany({
      where: { status: 'ACCEPTED', OR: [{ senderId: viewerId }, { receiverId: viewerId }] },
      select: { senderId: true, receiverId: true },
    });
    const friendIds = acceptedFriendships.map((friendship) => friendship.senderId === viewerId ? friendship.receiverId : friendship.senderId);
    const visiblePosts = { OR: [{ authorId: viewerId }, { author: { isPrivate: false } }, { authorId: { in: friendIds } }] };
    const posts = await this.prisma.post.findMany({
      where: authorId ? { AND: [visiblePosts, { authorId }] } : visiblePosts,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      take: limit + 1,
      include: {
        author: { select: { id: true, username: true, profile: { select: { avatarUrl: true } } } },
        images: true,
        _count: { select: { comments: true, likes: true } },
        likes: { where: { userId: viewerId }, select: { id: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const hasMore = posts.length > limit;
    const items = hasMore ? posts.slice(0, limit) : posts;
    return {
      items: items.map(({ likes: viewerLikes, ...post }) => ({
        ...post,
        commentCount: post._count.comments,
        likeCount: post._count.likes,
        likedByViewer: viewerLikes.length > 0,
        friendship: post.author.id === viewerId
          ? { status: 'SELF', requestId: null }
          : friendships.find((friendship) => friendship.senderId === post.author.id || friendship.receiverId === post.author.id)
            ? {
              status: friendships.find((friendship) => friendship.senderId === post.author.id || friendship.receiverId === post.author.id)?.status,
              requestId: friendships.find((friendship) => friendship.senderId === post.author.id || friendship.receiverId === post.author.id)?.id,
            }
            : { status: 'NONE', requestId: null },
      })),
      nextCursor: hasMore ? items[items.length - 1].id : null,
      hasMore,
    };
  }

  async findLikedPosts(viewerId: string, cursor?: string, requestedLimit = 8) {
    const limit = Math.min(Math.max(requestedLimit, 1), 20);
    const acceptedFriendships = await this.prisma.friendship.findMany({
      where: { status: 'ACCEPTED', OR: [{ senderId: viewerId }, { receiverId: viewerId }] },
      select: { senderId: true, receiverId: true },
    });
    const friendIds = acceptedFriendships.map((friendship) =>
      friendship.senderId === viewerId ? friendship.receiverId : friendship.senderId,
    );
    const likes = await this.prisma.postLike.findMany({
      where: {
        userId: viewerId,
        post: {
          OR: [
            { authorId: viewerId },
            { author: { isPrivate: false } },
            { authorId: { in: friendIds } },
          ],
        },
      },
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      take: limit + 1,
      include: {
        post: {
          include: {
            author: { select: { id: true, username: true, profile: { select: { avatarUrl: true } } } },
            images: true,
            _count: { select: { comments: true, likes: true } },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const hasMore = likes.length > limit;
    const items = hasMore ? likes.slice(0, limit) : likes;

    return {
      items: items.map(({ post }) => ({
        ...post,
        commentCount: post._count.comments,
        likeCount: post._count.likes,
        likedByViewer: true,
        friendship: post.author.id === viewerId
          ? { status: 'SELF', requestId: null }
          : { status: friendIds.includes(post.author.id) ? 'ACCEPTED' : 'NONE', requestId: null },
      })),
      nextCursor: hasMore ? items[items.length - 1].id : null,
      hasMore,
    };
  }

  async findOne(id: string) {
    const post = await this.prisma.post.findUnique({
      where: { id },
      include: { author: { select: { id: true, username: true } }, images: true },
    });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  async findComments(postId: string, viewerId: string) {
    await this.assertCanViewPost(postId, viewerId);
    const comments = await this.prisma.postComment.findMany({
      where: { postId },
      include: {
        author: { select: { id: true, username: true, profile: { select: { avatarUrl: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return comments.reverse();
  }

  async createComment(postId: string, authorId: string, content: string) {
    const postAuthorId = await this.assertCanViewPost(postId, authorId);
    const trimmedContent = content.trim();
    if (!trimmedContent) throw new BadRequestException('A comment cannot be blank');
    const comment = await this.prisma.postComment.create({
      data: { postId, authorId, content: trimmedContent },
      include: {
        author: { select: { id: true, username: true, profile: { select: { avatarUrl: true } } } },
      },
    });
    if (postAuthorId !== authorId) {
      await this.eventEmitter.emitAsync('notification.create', {
        senderId: authorId,
        receiverId: postAuthorId,
        type: 'comment',
        message: `${comment.author.username} commented on your post.`,
        requestId: postId,
        resourceId: postId,
      });
    }
    return comment;
  }

  async create(authorId: string, dto: CreatePostDto) {
    dto.imageUrls?.forEach((url) => this.assertPostImageUrl(url));
    const post = await this.prisma.post.create({
      data: {
        title: dto.title,
        content: dto.content,
        authorId,
        images: dto.imageUrls ? { create: dto.imageUrls.map((url) => ({ url })) } : undefined,
      },
      include: { author: { select: { id: true, username: true } }, images: true },
    });
    await this.emitMentions(authorId, dto.content, post.id);
    await this.notifyFriendsOfPost(authorId, post.id, 'post_created', 'Your friend has created a new post.');
    return post;
  }

  async like(postId: string, userId: string) {
    const post = await this.prisma.post.findUnique({ where: { id: postId }, select: { authorId: true } });
    if (!post) throw new NotFoundException('Post not found');

    const existing = await this.prisma.postLike.findUnique({ where: { postId_userId: { postId, userId } } });
    if (existing) return { liked: true };

    await this.prisma.postLike.create({ data: { postId, userId } });

    if (post.authorId !== userId) {
      await this.eventEmitter.emitAsync('notification.create', {
        senderId: userId,
        receiverId: post.authorId,
        type: 'like',
        message: 'Someone liked your post.',
        requestId: postId,
        resourceId: postId,
      });
    }
    return { liked: true };
  }

  async unlike(postId: string, userId: string) {
    await this.prisma.postLike.deleteMany({ where: { postId, userId } });

    return { liked: false };
  }

  private async emitMentions(senderId: string, content: string, postId: string) {
    const usernames = [...content.matchAll(/@([a-zA-Z0-9_-]+)/g)].map((match) => match[1]);
    if (!usernames.length) return;

    const users = await this.prisma.user.findMany({
      where: { username: { in: usernames }, NOT: { id: senderId } },
      select: { id: true, username: true },
    });

    for (const user of users) {
      await this.eventEmitter.emitAsync('notification.create', {
        senderId,
        receiverId: user.id,
        type: 'mention',
        message: 'You have been mentioned in a post.',
        requestId: postId,
        resourceId: postId,
      });
    }
  }

  private async notifyFriendsOfPost(
    authorId: string,
    postId: string,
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
        requestId: postId,
        resourceId: postId,
      });
    }
  }

  async update(id: string, authorId: string, dto: UpdatePostDto) {
    await this.assertOwner(id, authorId);
    dto.imageUrls?.forEach((url) => this.assertPostImageUrl(url));
    const post = await this.prisma.post.update({
      where: { id },
      data: {
        title: dto.title,
        content: dto.content,
        ...(dto.imageUrls
          ? { images: { deleteMany: {}, create: dto.imageUrls.map((url) => ({ url })) } }
          : {}),
      },
      include: { author: { select: { id: true, username: true } }, images: true },
    });
    if (dto.content !== undefined) {
      await this.emitMentions(authorId, dto.content, post.id);
    }
    await this.notifyFriendsOfPost(authorId, post.id, 'post_updated', 'Your friend has updated a post.');
    return post;
  }

  async remove(id: string, authorId: string, role?: string) {
    // Load image URLs before deleting the post record.
    const post = await this.prisma.post.findUnique({
      where: { id },
      include: { images: true },
    });
    if (!post) throw new NotFoundException('Post not found');
    const isStaff = role === 'ADMIN' || role === 'MODERATOR';
    if (post.authorId !== authorId && !isStaff) {
      throw new ForbiddenException('You can only delete your own posts');
    }
    const deleted = await this.prisma.post.delete({ where: { id } });
    // This enables deleting uploaded images when the post is removed.
    for (const image of post.images) {
      if (image.url.startsWith('/uploads/posts/')) {
        const relativePath = image.url.replace(/^\/+/, '');
        const fullPath = join(process.cwd(), relativePath);
        await unlink(fullPath).catch(() => undefined);
      }
    }
    await this.notifyFriendsOfPost(authorId, id, 'post_deleted', 'Your friend has deleted a post.');
    return deleted;
  }

  async addImage(id: string, authorId: string, url: string) {
    await this.assertOwner(id, authorId);
    this.assertPostImageUrl(url);
    return this.prisma.postImage.create({ data: { postId: id, url } });
  }

  async removeImage(postId: string, imageId: string, authorId: string) {
    await this.assertOwner(postId, authorId);
    const image = await this.prisma.postImage.findFirst({ where: { id: imageId, postId } });
    if (!image) throw new NotFoundException('Post image not found');
    return this.prisma.postImage.delete({ where: { id: imageId } });
  }

  private async assertOwner(id: string, authorId: string) {
    const post = await this.prisma.post.findUnique({ where: { id }, select: { authorId: true } });
    if (!post) throw new NotFoundException('Post not found');
    if (post.authorId !== authorId) throw new ForbiddenException('You can only edit your own posts');
  }

  private async assertCanViewPost(postId: string, viewerId: string): Promise<string> {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { authorId: true, author: { select: { isPrivate: true } } },
    });
    if (!post) throw new NotFoundException('Post not found');
    if (post.authorId === viewerId || !post.author.isPrivate) return post.authorId;

    const friendship = await this.prisma.friendship.findFirst({
      where: {
        status: 'ACCEPTED',
        OR: [
          { senderId: viewerId, receiverId: post.authorId },
          { senderId: post.authorId, receiverId: viewerId },
        ],
      },
      select: { id: true },
    });
    if (!friendship) throw new ForbiddenException('You cannot view comments on this post');
    return post.authorId;
  }

  private assertPostImageUrl(url: string) {
    if (!/^(\/uploads\/posts\/[A-Za-z0-9._-]+|https?:\/\/[^\s]+)$/.test(url)) {
      throw new BadRequestException('The image URL must be a local upload path or an HTTP(S) URL');
    }
  }
}
