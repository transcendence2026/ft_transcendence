import { Logger } from '@nestjs/common';
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import WebSocket from 'ws';
import { PresenceService, RoomService } from './websocket.service.js';
import jwt from 'jsonwebtoken';
import { DirectMessageDto, JoinRoomDto, MessagePayloadDto, TypingDto } from './dto/messagePayload.dto.js';
import { MessagesService } from '../messages/messages.service.js';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  localizeBackendMessage,
  type SupportedLanguage,
} from '../common/localized-http-exception.filter.js';

export type Client = {
  userId?: string;
  language?: SupportedLanguage;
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
      const languageCookie = cookieHeader
        .split(';')
        .map((cookie: string) => cookie.trim())
        .find((cookie: string) => cookie.startsWith('tastesync-language='))
        ?.split('=')[1]
        ?.toLowerCase()
        .split('-')[0];
      client.language =
        languageCookie === 'es' || languageCookie === 'fr' ? languageCookie : 'en';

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
      client.close(1008, localizeBackendMessage('Token missing', client.language ?? 'en'));
      return;
    }

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET as string);

      if (typeof payload === 'string' || (!payload.id && !payload.sub)) {
        client.close(1008, localizeBackendMessage('Invalid token', client.language ?? 'en'));
        return;
      }

      const userId = String(payload.id ?? payload.sub);

      client.userId = userId;
      void this.presenceService.addClient(userId, client).catch((error) => {
        this.logger.error(
          `WebSocket presence could not be initialized for ${userId}`,
          error instanceof Error ? error.stack : String(error),
        );
      });
      this.logger.log(`WebSocket client authenticated: ${userId}`);

      client.send(JSON.stringify({
        event: 'ws:ready',
        data: { userId },
      }));
    } catch {
      this.logger.warn('WebSocket: Invalid or expired token');
      client.close(1008, localizeBackendMessage('Invalid token', client.language ?? 'en'));
    }
  }

  handleDisconnect(client: ConnectedClient) {
    if (!client.userId) {
      return;
    }

    this.presenceService.removeClient(client.userId, client);

    this.logger.log('The client has closed the page or lost the connection.');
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

  @SubscribeMessage('language:set')
  handleLanguageChange(
    @MessageBody() data: { language?: string },
    @ConnectedSocket() client: Client,
  ) {
    if (data.language === 'en' || data.language === 'es' || data.language === 'fr') {
      client.language = data.language;
    }
  }

  @SubscribeMessage('chat:message')
  async handleDirectMessage(@MessageBody() data: DirectMessageDto, @ConnectedSocket() client: Client) {
    if (!client.userId) {
      return;
    }

    try {
      const savedMessage = await this.messagesService.createMessage(client.userId, data.receiverId, data.text);

      if (client.userId !== data.receiverId) {
        await this.eventEmitter.emitAsync('notification.create', {
          senderId: client.userId,
          receiverId: data.receiverId,
          type: 'message',
          message: 'You have received a new message.',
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
      const localizedMessage = localizeBackendMessage(message, client.language ?? 'en');
      this.presenceService.getUserSockets(client.userId)?.forEach((socket) => {
        socket.send(JSON.stringify({
          event: 'chat:error',
          data: { message: localizedMessage },
        }));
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