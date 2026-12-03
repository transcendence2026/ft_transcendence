import { jest } from '@jest/globals';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { FriendshipStatus } from '@prisma/client';
import { FriendsService } from './friends.service.js';

type FriendshipMock = {
  id: string;
  senderId: string;
  receiverId: string;
  status: FriendshipStatus;
};

function asyncMock<T>() {
  return jest.fn<(...args: unknown[]) => Promise<T>>();
}

describe('FriendsService notifications', () => {
  it('notifies the requester when their request is accepted', async () => {
    const request: FriendshipMock = {
      id: 'request-1',
      senderId: 'requester-1',
      receiverId: 'accepter-1',
      status: FriendshipStatus.PENDING,
    };
    const prisma = {
      friendship: {
        findUnique: asyncMock<FriendshipMock | null>().mockResolvedValue(request),
        update: asyncMock<FriendshipMock>().mockResolvedValue({
          ...request,
          status: FriendshipStatus.ACCEPTED,
        }),
      },
    };
    const eventEmitter = { emitAsync: asyncMock<unknown[]>().mockResolvedValue([]) };
    const service = new FriendsService(prisma as never, eventEmitter as unknown as EventEmitter2);

    await service.acceptRequest('request-1', 'accepter-1');

    expect(eventEmitter.emitAsync).toHaveBeenCalledWith('notification.create', {
      senderId: 'accepter-1',
      receiverId: 'requester-1',
      type: 'friend_accepted',
      message: 'Your friend request has been accepted.',
    });
  });

  it('notifies the requester when their request is rejected', async () => {
    const request = {
      id: 'request-2',
      senderId: 'requester-2',
      receiverId: 'rejecter-1',
      status: FriendshipStatus.PENDING,
    };
    const prisma = {
      friendship: {
        findUnique: asyncMock<FriendshipMock | null>().mockResolvedValue(request),
        update: asyncMock<FriendshipMock>().mockResolvedValue({
          ...request,
          status: FriendshipStatus.DECLINED,
        }),
      },
    };
    const eventEmitter = { emitAsync: asyncMock<unknown[]>().mockResolvedValue([]) };
    const service = new FriendsService(prisma as never, eventEmitter as unknown as EventEmitter2);

    await service.rejectRequest('request-2', 'rejecter-1');

    expect(eventEmitter.emitAsync).toHaveBeenCalledWith('notification.create', {
      senderId: 'rejecter-1',
      receiverId: 'requester-2',
      type: 'friend_rejected',
      message: 'Tu solicitud de amistad ha sido rechazada.',
      requestId: 'request-2',
    });
  });

  it('notifies the receiver when a pending request is cancelled', async () => {
    const request = {
      id: 'request-3',
      senderId: 'sender-1',
      receiverId: 'receiver-1',
      status: FriendshipStatus.PENDING,
    };
    const prisma = {
      friendship: {
        findUnique: asyncMock<typeof request>().mockResolvedValue(request),
        delete: asyncMock<typeof request>().mockResolvedValue(request),
      },
    };
    const eventEmitter = { emitAsync: asyncMock<unknown[]>().mockResolvedValue([]) };
    const service = new FriendsService(prisma as never, eventEmitter as unknown as EventEmitter2);

    await service.cancelRequest('request-3', 'sender-1');

    expect(eventEmitter.emitAsync).toHaveBeenCalledWith('notification.create', {
      senderId: 'sender-1',
      receiverId: 'receiver-1',
      type: 'friend_request_cancelled',
      message: 'Una solicitud de amistad pendiente ha sido cancelada.',
      requestId: 'request-3',
    });
  });

  it('notifies the other user when a friendship is removed', async () => {
    const friendship = {
      id: 'friendship-1',
      senderId: 'user-1',
      receiverId: 'user-2',
      status: FriendshipStatus.ACCEPTED,
    };
    const prisma = {
      friendship: {
        findFirst: asyncMock<typeof friendship>().mockResolvedValue(friendship),
        delete: asyncMock<typeof friendship>().mockResolvedValue(friendship),
      },
    };
    const eventEmitter = { emitAsync: asyncMock<unknown[]>().mockResolvedValue([]) };
    const service = new FriendsService(prisma as never, eventEmitter as unknown as EventEmitter2);

    await service.removeFriend('user-2', 'user-1');

    expect(eventEmitter.emitAsync).toHaveBeenCalledWith('notification.create', {
      senderId: 'user-1',
      receiverId: 'user-2',
      type: 'friend_removed',
      message: 'Un usuario ha eliminado tu amistad.',
      requestId: 'friendship-1',
    });
  });
});
