import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

//@Global turns PrismaModule into a global module.
//It is automatically available in all other modules (such as AuthModule, UsersModule, etc.)
//without needing to import it explicitly into each one.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}