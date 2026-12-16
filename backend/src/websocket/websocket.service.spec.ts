import { jest } from '@jest/globals';
import { PresenceService, RoomService } from './websocket.service.js';

describe('RoomService', () => {
  it('tracks users in rooms and removes empty rooms', () => {
    const service = new RoomService();

    service.joinRoom('user-1', 'chat-1');
    service.joinRoom('user-1', 'chat-1');
    service.joinRoom('user-2', 'chat-1');

    expect(service.getUsersInRoom('chat-1')).toEqual(new Set(['user-1', 'user-2']));

    service.leaveRoom('user-1', 'chat-1');
    expect(service.getUsersInRoom('chat-1')).toEqual(new Set(['user-2']));

    service.leaveRoom('user-2', 'chat-1');
    expect(service.getUsersInRoom('chat-1')).toBeUndefined();
  });

  it('ignores leaving a room that does not exist', () => {
    const service = new RoomService();

    expect(() => service.leaveRoom('user-1', 'missing-room')).not.toThrow();
  });
});

describe('PresenceService', () => {
  it('keeps a reconnecting user online when the previous socket disconnects late', async () => {
    const statuses: string[] = [];
    let releaseOfflineUpdate: (() => void) | undefined;
    const offlineUpdate = new Promise<void>((resolve) => {
      releaseOfflineUpdate = resolve;
    });
    const prisma = {
      user: {
        update: jest.fn(async ({ data }: { data: { status: string } }) => {
          statuses.push(data.status);
          if (data.status === 'OFFLINE') await offlineUpdate;
        }),
      },
      friendship: {
        findMany: jest.fn(async () => []),
      },
    };
    const service = new PresenceService(prisma as never);
    const oldSocket = { send: jest.fn() };
    const newSocket = { send: jest.fn() };

    await service.addClient('user-1', oldSocket as never);
    statuses.length = 0;
    const disconnecting = service.removeClient('user-1', oldSocket as never);
    await service.addClient('user-1', newSocket as never);
    releaseOfflineUpdate?.();
    await disconnecting;

    expect(statuses).toEqual(['OFFLINE', 'ONLINE', 'ONLINE']);
    expect(prisma.friendship.findMany).toHaveBeenCalledTimes(2);
  });
});
