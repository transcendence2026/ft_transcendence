import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class MessagesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  findConversation(myId: string, friendId: string) {
    return this.prisma.message.findMany({
      where: { OR: [{ senderId: friendId, receiverId: myId }, { senderId: myId, receiverId: friendId }] },
      orderBy: { createdAt: 'asc' },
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
  }

  async assertCanMessage(senderId: string, receiverId: string) {
    if (senderId === receiverId) {
      throw new ForbiddenException('Cannot message yourself');
    }

    const blocked = await this.prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: senderId, blockedId: receiverId },
          { blockerId: receiverId, blockedId: senderId },
        ],
      },
      select: { id: true },
    });

    if (blocked) {
      throw new ForbiddenException('Cannot message a blocked user');
    }
  }

  async findConversations(userId: string, archived = false) {
    const [messages, archivedConversations] = await Promise.all([
      this.prisma.message.findMany({
      where: { OR: [{ senderId: userId }, { receiverId: userId }] },
      orderBy: { createdAt: 'desc' },
      select: {
        senderId: true,
        receiverId: true,
        text: true,
        createdAt: true,
        sender: {
          select: {
            id: true,
            username: true,
            profile: { select: { avatarUrl: true } },
          },
        },
        receiver: {
          select: {
            id: true,
            username: true,
            profile: { select: { avatarUrl: true } },
          },
        },
      },
      }),
      this.prisma.conversationArchive.findMany({
        where: { userId },
        select: {
          peerId: true,
          archivedAt: true,
          peer: {
            select: {
              id: true,
              username: true,
              profile: { select: { avatarUrl: true } },
            },
          },
        },
      }),
    ]);
    const archivedPeerIds = new Set(archivedConversations.map(({ peerId }) => peerId));

    const conversations = new Map<string, {
      userId: string;
      username: string;
      avatarUrl: string | null;
      lastMessage: string;
      lastMessageAt: Date;
    }>();

    for (const message of messages) {
      const peer = message.senderId === userId ? message.receiver : message.sender;
      if (!conversations.has(peer.id)) {
        conversations.set(peer.id, {
          userId: peer.id,
          username: peer.username,
          avatarUrl: peer.profile?.avatarUrl ?? null,
          lastMessage: message.text,
          lastMessageAt: message.createdAt,
        });
      }
    }

    // Empty chats can still be archived; surface them in the archived list.
    if (archived) {
      for (const entry of archivedConversations) {
        if (!conversations.has(entry.peerId)) {
          conversations.set(entry.peerId, {
            userId: entry.peer.id,
            username: entry.peer.username,
            avatarUrl: entry.peer.profile?.avatarUrl ?? null,
            lastMessage: '',
            lastMessageAt: entry.archivedAt,
          });
        }
      }
    }

    return [...conversations.values()].filter(
      (conversation) => archivedPeerIds.has(conversation.userId) === archived,
    );
  }

  async archiveConversation(userId: string, peerId: string) {
    if (userId === peerId) {
      throw new ForbiddenException('Cannot archive a conversation with yourself');
    }

    const peer = await this.prisma.user.findUnique({
      where: { id: peerId },
      select: { id: true },
    });
    if (!peer) throw new NotFoundException('User not found');

    return this.prisma.conversationArchive.upsert({
      where: { userId_peerId: { userId, peerId } },
      create: { userId, peerId },
      update: {},
    });
  }

  unarchiveConversation(userId: string, peerId: string) {
    return this.prisma.conversationArchive.deleteMany({
      where: { userId, peerId },
    });
  }

  async createMessage(senderId: string, receiverId: string, text: string) {
    await this.assertCanMessage(senderId, receiverId);
    return this.prisma.message.create({
      data: { senderId, receiverId, text },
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
  }
}