import { jest } from '@jest/globals';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ForbiddenException } from '@nestjs/common';
import { PostsService } from './posts.service.js';

describe('PostsService comments', () => {
  it('creates a trimmed comment on a visible post', async () => {
    const savedComment = {
      id: 'comment-1',
      content: 'Looks delicious!',
      postId: 'post-1',
      authorId: 'viewer-1',
      author: { id: 'viewer-1', username: 'viewer', profile: null },
    };
    const prisma = {
      post: {
        findUnique: jest.fn().mockResolvedValue({
          authorId: 'author-1',
          author: { isPrivate: false },
        }),
      },
      postComment: {
        create: jest.fn().mockResolvedValue(savedComment),
      },
      friendship: {
        findFirst: jest.fn(),
      },
    };
    const eventEmitter = { emitAsync: jest.fn().mockResolvedValue([]) };
    const service = new PostsService(
      prisma as never,
      eventEmitter as unknown as EventEmitter2,
    );

    const result = await service.createComment('post-1', 'viewer-1', '  Looks delicious!  ');

    expect(result).toBe(savedComment);
    expect(prisma.postComment.create).toHaveBeenCalledWith(expect.objectContaining({
      data: { postId: 'post-1', authorId: 'viewer-1', content: 'Looks delicious!' },
    }));
    expect(eventEmitter.emitAsync).toHaveBeenCalledWith('notification.create', {
      senderId: 'viewer-1',
      receiverId: 'author-1',
      type: 'comment',
      message: 'viewer commented on your post.',
      requestId: 'post-1',
      resourceId: 'post-1',
    });
  });

  it('does not notify the owner when they comment on their own post', async () => {
    const prisma = {
      post: {
        findUnique: jest.fn().mockResolvedValue({
          authorId: 'author-1',
          author: { isPrivate: false },
        }),
      },
      postComment: {
        create: jest.fn().mockResolvedValue({
          id: 'comment-1',
          author: { id: 'author-1', username: 'author' },
        }),
      },
      friendship: { findFirst: jest.fn() },
    };
    const eventEmitter = { emitAsync: jest.fn().mockResolvedValue([]) };
    const service = new PostsService(
      prisma as never,
      eventEmitter as unknown as EventEmitter2,
    );

    await service.createComment('post-1', 'author-1', 'Adding a note.');

    expect(eventEmitter.emitAsync).not.toHaveBeenCalled();
  });

  it('does not expose comments on a private post to non-friends', async () => {
    const prisma = {
      post: {
        findUnique: jest.fn().mockResolvedValue({
          authorId: 'author-1',
          author: { isPrivate: true },
        }),
      },
      postComment: { findMany: jest.fn() },
      friendship: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const service = new PostsService(
      prisma as never,
      { emitAsync: jest.fn().mockResolvedValue([]) } as unknown as EventEmitter2,
    );

    await expect(service.findComments('post-1', 'viewer-1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.postComment.findMany).not.toHaveBeenCalled();
  });
});
