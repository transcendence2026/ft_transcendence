import { jest } from '@jest/globals';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PostsService } from './posts.service.js';

function asyncMock<T>() {
  return jest.fn<(...args: unknown[]) => Promise<T>>();
}

describe('PostsService notifications', () => {
  it('notifies accepted friends when a post is created', async () => {
    const created = {
      id: 'post-1',
      title: 'Hello',
      content: 'world',
      authorId: 'author-1',
      author: { id: 'author-1', username: 'author' },
      images: [],
    };
    const friendships = [
      { senderId: 'author-1', receiverId: 'friend-1' },
      { senderId: 'friend-2', receiverId: 'author-1' },
    ];
    const prisma = {
      post: {
        create: asyncMock<typeof created>().mockResolvedValue(created),
      },
      user: {
        findMany: asyncMock<unknown[]>().mockResolvedValue([]),
      },
      friendship: {
        findMany: asyncMock<typeof friendships>().mockResolvedValue(friendships),
      },
    };
    const eventEmitter = { emitAsync: asyncMock<unknown[]>().mockResolvedValue([]) };
    const service = new PostsService(prisma as never, eventEmitter as unknown as EventEmitter2);

    await service.create('author-1', { title: 'Hello', content: 'world' });

    expect(eventEmitter.emitAsync).toHaveBeenCalledWith('notification.create', {
      senderId: 'author-1',
      receiverId: 'friend-1',
      type: 'post_created',
      message: 'Your friend has created a new post.',
      requestId: 'post-1',
      resourceId: 'post-1',
    });
    expect(eventEmitter.emitAsync).toHaveBeenCalledWith('notification.create', {
      senderId: 'author-1',
      receiverId: 'friend-2',
      type: 'post_created',
      message: 'Your friend has created a new post.',
      requestId: 'post-1',
      resourceId: 'post-1',
    });
  });
});
