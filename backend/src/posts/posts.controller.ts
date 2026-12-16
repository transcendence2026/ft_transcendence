import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { AddPostImageDto } from './dto/add-post-image.dto.js';
import { CreatePostCommentDto } from './dto/create-post-comment.dto.js';
import { CreatePostDto } from './dto/create-post.dto.js';
import { UpdatePostDto } from './dto/update-post.dto.js';
import { PostsService } from './posts.service.js';

@Controller('api/posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @UseGuards(JwtAuthGuard)
  @Get(':id/comments')
  findComments(@Param('id') id: string, @Req() req: any) {
    return this.postsService.findComments(id, req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/comments')
  createComment(@Param('id') id: string, @Req() req: any, @Body() dto: CreatePostCommentDto) {
    return this.postsService.createComment(id, req.user.id, dto.content);
  }

  @Get()
  findAll() { return this.postsService.findAll(); }

  @UseGuards(JwtAuthGuard)
  @Get('liked')
  findLiked(@Req() req: any, @Query('cursor') cursor?: string, @Query('limit') limit?: string) {
    const parsedLimit = limit ? Number.parseInt(limit, 10) : 8;
    return this.postsService.findLikedPosts(req.user.id, cursor, Number.isNaN(parsedLimit) ? 8 : parsedLimit);
  }

  @Get(':id')
  findOne(@Param('id') id: string) { return this.postsService.findOne(id); }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Req() req: any, @Body() dto: CreatePostDto) { return this.postsService.create(req.user.id, dto); }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Param('id') id: string, @Req() req: any, @Body() dto: UpdatePostDto) {
    return this.postsService.update(id, req.user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: any) {
    return this.postsService.remove(id, req.user.id, req.user.role);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/images')
  addImage(@Param('id') id: string, @Req() req: any, @Body() dto: AddPostImageDto) {
    return this.postsService.addImage(id, req.user.id, dto.url);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/like')
  like(@Param('id') id: string, @Req() req: any) {
    return this.postsService.like(id, req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id/like')
  unlike(@Param('id') id: string, @Req() req: any) {
    return this.postsService.unlike(id, req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id/images/:imageId')
  removeImage(@Param('id') id: string, @Param('imageId') imageId: string, @Req() req: any) {
    return this.postsService.removeImage(id, imageId, req.user.id);
  }
}
