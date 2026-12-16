import { Controller, Delete, Get, Header, Inject, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { MessagesService } from './messages.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('api/message')
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(@Inject(MessagesService) private readonly messagesService: MessagesService) {}

  @Get('conversations')
  @Header('Cache-Control', 'private, no-store')
  findConversations(@Req() req: any, @Query('archived') archived?: string) {
    return this.messagesService.findConversations(req.user.id, archived === 'true');
  }

  @Post('conversations/:peerId/archive')
  archiveConversation(@Req() req: any, @Param('peerId') peerId: string) {
    return this.messagesService.archiveConversation(req.user.id, peerId);
  }

  @Delete('conversations/:peerId/archive')
  unarchiveConversation(@Req() req: any, @Param('peerId') peerId: string) {
    return this.messagesService.unarchiveConversation(req.user.id, peerId);
  }

  @Get(':friendId')
  @Header('Cache-Control', 'private, no-store')
  findConversation(@Req() req: any, @Param('friendId') id: string) {
    return this.messagesService.findConversation(req.user.id, id);
  }
}