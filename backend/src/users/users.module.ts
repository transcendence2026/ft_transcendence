import { Module } from '@nestjs/common';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { GastronomicJournalService } from './gastronomic-journal.service.js';

@Module({
  imports: [AuthModule],        // 1. External module this module depends on
  controllers: [UsersController], // 2. Controllers that handle HTTP requests
  providers: [UsersService, GastronomicJournalService],     // 3. Services containing business and database logic
  exports: [UsersService],        // 4. (Optional) Export the service if other modules need it
})
export class UsersModule {}