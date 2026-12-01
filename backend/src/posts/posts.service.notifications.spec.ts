import { jest } from '@jest/globals';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PostsService } from './posts.service.js';

describe('PostsService notifications', () => {
  it('notifies accepted friends when a post is created', async () => {
    const prisma = {
      post: {
        create: jest.fn().mockResolvedValue({
          id: 'post-1',
          title: 'Hello',
          content: 'world',
          authorId: 'author-1',
          author: { id: 'author-1', username: 'author' },
          images: [],
        }),
      },
      user: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      friendship: {
        findMany: jest.fn().mockResolvedValue([
          { senderId: 'author-1', receiverId: 'friend-1' },
          { senderId: 'friend-2', receiverId: 'author-1' },
        ]),
      },
    };
    const eventEmitter = { emitAsync: jest.fn().mockResolvedValue([]) };
    const service = new PostsService(prisma as never, eventEmitter as unknown as EventEmitter2);

    await service.create('author-1', { title: 'Hello', content: 'world' });

    expect(eventEmitter.emitAsync).toHaveBeenCalledWith('notification.create', {
      senderId: 'author-1',
      receiverId: 'friend-1',
      type: 'post_created',
      message: 'Tu amigo ha publicado algo nuevo.',
      requestId: 'post-1',
    });
    expect(eventEmitter.emitAsync).toHaveBeenCalledWith('notification.create', {
      senderId: 'author-1',
      receiverId: 'friend-2',
      type: 'post_created',
      message: 'Tu amigo ha publicado algo nuevo.',
      requestId: 'post-1',
    });
  });
});
