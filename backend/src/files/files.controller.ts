import { 
  Controller, 
  Post,
  Delete,
  UseGuards, 
  UseInterceptors, 
  UploadedFile, 
  BadRequestException,
  UnauthorizedException,
  Req,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { fileTypeFromFile } from 'file-type';
import { unlink } from 'node:fs/promises';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { createMulterOptions } from './multer-opts-builder.js';

// The client sends a POST request.
// It sends the Authorization: Bearer TOKEN header.
// JwtAuthGuard validates the token.
// FileInterceptor looks for the multipart field named file.
// Multer validates and saves the file.
// The method receives the file through @UploadedFile().
// The controller returns the filename and public URL.

@Controller('api/files')
@UseGuards(JwtAuthGuard) // 1. Protects all routes in this controller with JWT.
export class FilesController {
  usersService: any;

  private async ensureJpegOrPng(file: Express.Multer.File) {
    const detectedType = await fileTypeFromFile(file.path);
    if (!detectedType || !['image/jpeg', 'image/png'].includes(detectedType.mime)) {
      await unlink(file.path).catch(() => undefined);
      throw new BadRequestException('Only real JPEG and PNG images are allowed');
    }
  }

  @Post('upload')
  @UseInterceptors(FileInterceptor('file', createMulterOptions('')))
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('You need to attach an image file');
    }
    await this.ensureJpegOrPng(file);

    return {
      filename: file.filename,
      url: `/uploads/${file.filename}`,
    };
  }


// Waiting for the post logic to be moved to post.service.ts, where the database will be updated with the post image URL, then returned to the frontend to display in the created post.
  @Post(['post', 'upload/post'])
  @UseInterceptors(FileInterceptor('file', createMulterOptions('posts')))
  async uploadPostImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('You need to attach an image file');
    }
    await this.ensureJpegOrPng(file);

    // 3. Returns the corresponding URL for post images.
    return {
      filename: file.filename,
      url: `/uploads/posts/${file.filename}`,
    };
  }
}