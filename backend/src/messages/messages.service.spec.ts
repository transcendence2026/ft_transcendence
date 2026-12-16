import { jest } from '@jest/globals';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MessagesService } from './messages.service.js';

function asyncMock<T>() {
  return jest.fn<(...args: unknown[]) => Promise<T>>();
}

describe('MessagesService conversations', () => {
  it('returns each peer conversation using its latest message', async () => {
    const newest = new Date('2026-11-25T10:00:00.000Z');
    const older = new Date('2026-11-24T10:00:00.000Z');
    const messages = [
      {
        senderId: 'me',
        receiverId: 'friend-1',
        text: 'Latest with friend 1',
        createdAt: newest,
        sender: { id: 'me', username: 'me', profile: { avatarUrl: 'me.png' } },
        receiver: { id: 'friend-1', username: 'friend1', profile: { avatarUrl: 'f1.png' } },
      },
      {
        senderId: 'friend-2',
        receiverId: 'me',
        text: 'Latest with friend 2',
        createdAt: older,
        sender: { id: 'friend-2', username: 'friend2', profile: { avatarUrl: 'f2.png' } },
        receiver: { id: 'me', username: 'me', profile: { avatarUrl: 'me.png' } },
      },
      {
        senderId: 'friend-1',
        receiverId: 'me',
        text: 'Older with friend 1',
        createdAt: older,
        sender: { id: 'friend-1', username: 'friend1', profile: { avatarUrl: 'f1.png' } },
        receiver: { id: 'me', username: 'me', profile: { avatarUrl: 'me.png' } },
      },
    ];
    const prisma = {
      message: {
        findMany: asyncMock<typeof messages>().mockResolvedValue(messages),
      },
      conversationArchive: {
        findMany: asyncMock<{
          peerId: string;
          archivedAt: Date;
          peer: { id: string; username: string; profile: { avatarUrl: string | null } };
        }[]>().mockResolvedValue([
          {
            peerId: 'friend-1',
            archivedAt: newest,
            peer: { id: 'friend-1', username: 'friend1', profile: { avatarUrl: 'f1.png' } },
          },
          {
            peerId: 'empty-peer',
            archivedAt: older,
            peer: { id: 'empty-peer', username: 'empty', profile: { avatarUrl: null } },
          },
        ]),
      },
    };
    const service = new MessagesService(prisma as never);

    await expect(service.findConversations('me')).resolves.toEqual([
      {
        userId: 'friend-2',
        username: 'friend2',
        avatarUrl: 'f2.png',
        lastMessage: 'Latest with friend 2',
        lastMessageAt: older,
      },
    ]);
    expect(prisma.message.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { OR: [{ senderId: 'me' }, { receiverId: 'me' }] },
      orderBy: { createdAt: 'desc' },
    }));

    await expect(service.findConversations('me', true)).resolves.toEqual([
      {
        userId: 'friend-1',
        username: 'friend1',
        avatarUrl: 'f1.png',
        lastMessage: 'Latest with friend 1',
        lastMessageAt: newest,
      },
      {
        userId: 'empty-peer',
        username: 'empty',
        avatarUrl: null,
        lastMessage: '',
        lastMessageAt: older,
      },
    ]);
  });

  it('archives any existing peer even without messages', async () => {
    const prisma = {
      user: { findUnique: asyncMock<{ id: string } | null>().mockResolvedValue({ id: 'friend-1' }) },
      conversationArchive: {
        upsert: asyncMock<{ userId: string; peerId: string }>().mockResolvedValue({ userId: 'me', peerId: 'friend-1' }),
      },
    };
    const service = new MessagesService(prisma as never);

    await expect(service.archiveConversation('me', 'friend-1')).resolves.toEqual({
      userId: 'me',
      peerId: 'friend-1',
    });
    expect(prisma.conversationArchive.upsert).toHaveBeenCalledWith({
      where: { userId_peerId: { userId: 'me', peerId: 'friend-1' } },
      create: { userId: 'me', peerId: 'friend-1' },
      update: {},
    });

    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.archiveConversation('me', 'unknown')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects messaging when either user has blocked the other', async () => {
    const prisma = {
      block: {
        findFirst: asyncMock<{ id: string } | null>().mockResolvedValue({ id: 'block-1' }),
      },
      message: {
        create: asyncMock<unknown>(),
      },
    };
    const service = new MessagesService(prisma as never);

    await expect(service.createMessage('me', 'blocked', 'hi')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.message.create).not.toHaveBeenCalled();
  });

  it('creates a message when no block exists', async () => {
    const created = { id: 'message-2', senderId: 'me', receiverId: 'friend', text: 'hi' };
    const prisma = {
      block: {
        findFirst: asyncMock<{ id: string } | null>().mockResolvedValue(null),
      },
      message: {
        create: asyncMock<typeof created>().mockResolvedValue(created),
      },
    };
    const service = new MessagesService(prisma as never);

    await expect(service.createMessage('me', 'friend', 'hi')).resolves.toEqual(created);
    expect(prisma.message.create).toHaveBeenCalledWith({
      data: { senderId: 'me', receiverId: 'friend', text: 'hi' },
      include: {
        sender: {
          select: {
            id: true,
            username: true,
            profile: { select: { avatarUrl: true } },
          },
        },
      },
    });
  });
});
