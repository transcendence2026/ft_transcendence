import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AiChatController } from './ai-chat.controller.js';
import { AiChatService } from './ai-chat.service.js';
import { AiMenuToolsService } from './ai-menu-tools.service.js';

@Module({
  imports: [AuthModule],
  controllers: [AiChatController],
  providers: [AiChatService, AiMenuToolsService],
})
export class AiChatModule {}
