import { Body, Controller, Get, Delete, Header, Patch, Post, Param, Req, StreamableFile, UseGuards, UseInterceptors, UploadedFile, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { fileTypeFromFile } from 'file-type';
import { unlink } from 'node:fs/promises';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { createMulterOptions } from '../files/multer-opts-builder.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto.js';
import { UsersService } from './users.service.js';
import { GastronomicJournalService } from './gastronomic-journal.service.js';

@Controller('api/users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly gastronomicJournalService: GastronomicJournalService,
  ) {}

  // GET /api/users — admin/moderator user directory
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MODERATOR)
  listUsers() {
    return this.usersService.listUsers();
  }

  //GET /api/users/me
  @UseGuards(JwtAuthGuard)
  @Get('me')
  getCurrentUser(@Req() req: any) {
    return this.usersService.getProfile(req.user.id);
  }

  @Get('export/pdf')
  @Header('Content-Type', 'application/pdf')
  @Header('Content-Disposition', 'attachment; filename="gastronomic-journal.pdf"')
  async exportJournal(@Req() req: any): Promise<StreamableFile> {
    const pdf = await this.gastronomicJournalService.generatePdf(req.user.id);
    return new StreamableFile(pdf);
  }
  //PATCH /api/users/me
  @UseGuards(JwtAuthGuard)
  @Patch('me')
  updateCurrentUser(@Req() req: any, @Body() updateProfileDto: UpdateProfileDto) {
    return this.usersService.updateProfile(req.user.id, updateProfileDto);
  }

  // GET /api/users/blocked (MUST COME BEFORE :id!)
  @Get('blocked')
  getBlockedUsers(@Req() req: any) {
    return this.usersService.getBlockedUsers(req.user.id);
  }

  // POST /api/users/block/:id
  @Post('block/:id')
  blockUser(@Req() req: any) {
    return this.usersService.blockUser(req.user.id, req.params.id);
  }

  // DELETE /api/users/block/:id
  @Delete('block/:id')
  unblockUser(@Req() req: any) {
    return this.usersService.unblockUser(req.user.id, req.params.id);
  }


  // PATCH /api/users/:id — admin/moderator edit (role change = admin only)
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MODERATOR)
  adminUpdateUser(@Param('id') id: string, @Body() dto: AdminUpdateUserDto, @Req() req: any) {
    return this.usersService.adminUpdateUser(id, dto, req.user.id, req.user.role);
  }

  // DELETE /api/users/:id — admin-only hard delete
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  adminDeleteUser(@Param('id') id: string, @Req() req: any) {
    return this.usersService.adminDeleteUser(id, req.user.id);
  }

  //GET /api/users/:id
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getUser(@Req() req: any) {
    return this.usersService.getProfile(req.params.id, req.user.id);
  }

  @Post('avatar')
  @UseInterceptors(FileInterceptor('file', createMulterOptions('avatars')))
  async uploadAvatar(@UploadedFile() file: Express.Multer.File, @Req() req: any) {
    if (!file) {
      throw new BadRequestException('You need to attach an image file');
    }

    const detectedType = await fileTypeFromFile(file.path);
    if (!detectedType || !['image/jpeg', 'image/png'].includes(detectedType.mime)) {
      await unlink(file.path).catch(() => undefined);
      throw new BadRequestException('Only real JPEG and PNG images are allowed');
    }

    const userId = req.user?.id;
    if (!userId) {
      await unlink(file.path).catch(() => undefined);
      throw new UnauthorizedException('User not authenticated');
    }

    const url = `/uploads/avatars/${file.filename}`;

    try {
      const updatedUser = await this.usersService.updateAvatar(userId, url);
      return { filename: file.filename, url, user: updatedUser };
    } catch (error) {
      await unlink(file.path).catch(() => undefined);
      throw error;
    }
  }

  @Patch('avatar')
  async updateAvatar(
    @Body('avatarUrl') avatarUrl: string,
    @Req() req: any,
    ) {
    // 1. Validate that the request includes the avatarUrl field
    if (!avatarUrl) {
      throw new BadRequestException('You must provide the avatarUrl property');
    }

    // 2. Get the authenticated user's ID from the JWT
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    // 3. Delegate the database update to the service
    return this.usersService.updateAvatar(userId, avatarUrl);
  }

    @Delete('avatar')
    async deleteAvatar(@Req() req: any) {
        const userId = req.user?.id;
        if (!userId) {
            throw new UnauthorizedException('User not authenticated');
        }

        return this.usersService.deleteAvatar(userId);
    }

}