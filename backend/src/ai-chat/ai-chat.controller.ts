import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { AiChatDto } from './dto/ai-chat.dto.js';
import { AiChatService } from './ai-chat.service.js';

@UseGuards(JwtAuthGuard)
@Controller('api/ai')
export class AiChatController {
  constructor(private readonly aiChatService: AiChatService) {}

  @Post('chat')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  chat(@Body() dto: AiChatDto) {
    return this.aiChatService.chat(dto);
  }
}
