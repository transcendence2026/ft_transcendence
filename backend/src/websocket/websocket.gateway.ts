import { Logger } from '@nestjs/common';
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import WebSocket from 'ws';
import { PresenceService, RoomService } from './websocket.service.js';
import jwt from 'jsonwebtoken';
import { DirectMessageDto, JoinRoomDto, MessagePayloadDto, TypingDto } from './dto/messagePayload.dto.js';
import { MessagesService } from '../messages/messages.service.js';
import { EventEmitter2 } from '@nestjs/event-emitter';

export type Client = {
  userId?: string;
};

export type ConnectedClient = WebSocket & Client;

@WebSocketGateway()
export class WebsocketGateway {
  constructor(
    private readonly presenceService: PresenceService,
    private readonly roomService: RoomService,
    private readonly messagesService: MessagesService,
    private readonly eventEmitter: EventEmitter2,
  ) {}
  private readonly logger = new Logger(WebsocketGateway.name);

  handleConnection(client: ConnectedClient, request: any) {
    let token: string | undefined;

    const cookieHeader = request.headers?.cookie;
    if (cookieHeader) {
      const match = cookieHeader
        .split(';')
        .map((c: string) => c.trim())
        .find((c: string) => c.startsWith('accessToken='));
      if (match) {
        token = match.split('=')[1];
      }
    }

    if (!token && request.url?.includes('token=')) {
      token = request.url.split('token=')[1]?.split('&')[0];
    }

    if (!token) {
      this.logger.warn('WebSocket: Missing token in cookies or URL');
      client.close(1008, 'Token manquant');
      return;
    }

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET as string);

      if (typeof payload === 'string' || (!payload.id && !payload.sub)) {
        client.close(1008, 'Invalid token');
        return;
      }

      const userId = String(payload.id ?? payload.sub);

      client.userId = userId;
      this.presenceService.addClient(userId, client);
      this.logger.log(`WebSocket client authenticated: ${userId}`);

<<<<<<< HEAD
      client.send(JSON.stringify({
        event: 'ws:ready',
        data: { userId },
      }));
=======
      client.send('Welcome to the WebSocket!');
>>>>>>> origin/dev
    } catch {
      this.logger.warn('WebSocket: Invalid or expired token');
      client.close(1008, 'Invalid token');
    }
  }

  handleDisconnect(client: ConnectedClient) {
    if (!client.userId) {
      return;
    }

    this.presenceService.removeClient(client.userId, client);

    this.logger.log('Le client a fermé la page ou perdu la connexion.');
  }

  broadcastToRoom(roomName: string, message: string) {
    const userList = this.roomService.getUsersInRoom(roomName)

    userList?.forEach((userId) => {
      this.presenceService.getUserSockets(userId)?.forEach((socket) => socket.send(message));
    })
  }

  @SubscribeMessage('message')
  handleMessage(@MessageBody() data: MessagePayloadDto) {
    this.broadcastToRoom(data.roomName, data.message)
  }

  @SubscribeMessage('joinRoom')
  handleJoinRoom(@MessageBody() data: JoinRoomDto, @ConnectedSocket() client: Client) {
    if (!client.userId) {
      return;
    }

    this.roomService.joinRoom(client.userId, data.roomName);

    return {
      event: 'room:joined',
      data: { roomName: data.roomName },
    };
  }

  @SubscribeMessage('chat:message')
  async handleDirectMessage(@MessageBody() data: DirectMessageDto, @ConnectedSocket() client: Client) {
    if (!client.userId) {
      return;
    }

    try {
      const savedMessage = await this.messagesService.createMessage(client.userId, data.receiverId, data.text);

<<<<<<< HEAD
      if (client.userId !== data.receiverId) {
        await this.eventEmitter.emitAsync('notification.create', {
          senderId: client.userId,
          receiverId: data.receiverId,
          type: 'message',
          message: 'Has recibido un nuevo mensaje.',
        });
      }

      const receiver = this.presenceService.getUserSockets(data.receiverId);
      const senderSockets = this.presenceService.getUserSockets(client.userId);

      receiver?.forEach((user) => {
        user.send(JSON.stringify({ event: 'chat:receive', data: savedMessage }));
      });

      senderSockets?.forEach((user) => {
        user.send(JSON.stringify({ event: 'chat:receive', data: savedMessage }));
        if (receiver && receiver.size > 0) {
          user.send(JSON.stringify({ event: 'chat:delivered', data: { messageId: savedMessage.id } }));
        }
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to send message';
      this.presenceService.getUserSockets(client.userId)?.forEach((socket) => {
        socket.send(JSON.stringify({
          event: 'chat:error',
          data: { message },
        }));
=======
    if (client.userId !== data.receiverId) {
      this.eventEmitter.emit('notification.create', {
        senderId: client.userId,
        receiverId: data.receiverId,
        type: 'message',
        message: 'You have received a new message.',
>>>>>>> origin/dev
      });
    }
  }

  @SubscribeMessage('chat:typing')
  async handleTyping(@MessageBody() data: TypingDto, @ConnectedSocket() client: Client) {
    if (!client.userId || !data?.receiverId) {
      return;
    }

    try {
      await this.messagesService.assertCanMessage(client.userId, data.receiverId);
    } catch {
      return;
    }

    const receiver = this.presenceService.getUserSockets(data.receiverId);

    receiver?.forEach((user) => {
      user.send(JSON.stringify({
        event: 'chat:typing',
        data: { senderId: client.userId, isTyping: data.isTyping === true },
      }));
    });
  }
}