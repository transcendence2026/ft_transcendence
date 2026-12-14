import { jest } from '@jest/globals';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PostsService } from './posts.service.js';

function asyncMock<T>() {
  return jest.fn<(...args: unknown[]) => Promise<T>>();
}

describe('PostsService liked posts', () => {
  it('includes the viewer like state and total likes in the feed', async () => {
    const posts = [{
      id: 'post-1',
      author: { id: 'viewer-1', username: 'viewer', profile: null },
      images: [],
      _count: { comments: 1, likes: 4 },
      likes: [{ id: 'like-1' }],
    }];
    const prisma = {
      friendship: {
        findMany: asyncMock<[]>()
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([]),
      },
      post: {
        findMany: asyncMock<typeof posts>().mockResolvedValue(posts),
      },
    };
    const service = new PostsService(prisma as never, {} as EventEmitter2);

    const result = await service.findFeed('viewer-1');

    expect(result.items[0]).toMatchObject({
      likeCount: 4,
      likedByViewer: true,
    });
  });

  it('returns only liked posts the viewer can access with like metadata', async () => {
    const friendships = [{ senderId: 'viewer-1', receiverId: 'friend-1' }];
    const likedRows = [{
      id: 'like-1',
      post: {
        id: 'post-1',
        title: 'Dinner',
        content: 'A shared meal',
        author: {
          id: 'friend-1',
          username: 'friend',
          profile: { avatarUrl: null },
        },
        images: [],
        _count: { comments: 2, likes: 3 },
      },
    }];
    const prisma = {
      friendship: {
        findMany: asyncMock<typeof friendships>().mockResolvedValue(friendships),
      },
      postLike: {
        findMany: asyncMock<typeof likedRows>().mockResolvedValue(likedRows),
      },
    };
    const service = new PostsService(prisma as never, {} as EventEmitter2);

    const result = await service.findLikedPosts('viewer-1');

    expect(prisma.postLike.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        userId: 'viewer-1',
        post: {
          OR: [
            { authorId: 'viewer-1' },
            { author: { isPrivate: false } },
            { authorId: { in: ['friend-1'] } },
          ],
        },
      },
    }));
    expect(result.items[0]).toMatchObject({
      id: 'post-1',
      commentCount: 2,
      likeCount: 3,
      likedByViewer: true,
      friendship: { status: 'ACCEPTED', requestId: null },
    });
    expect(result).toMatchObject({ nextCursor: null, hasMore: false });
  });
});
