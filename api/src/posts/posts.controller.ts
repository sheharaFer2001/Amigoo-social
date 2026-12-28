import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  // Protected route: create a new post
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard)
  @Post()
  createPost(@Req() req: Request, @Body() dto: CreatePostDto) {
    const user = req['user'] as { sub: string };
    return this.postsService.createPost(user.sub, dto);
  }

  // Public route: view a single post with comments and like/comment counts
  @Get(':id')
  getPostById(@Param('id') postId: string) {
    return this.postsService.getPostById(postId);
  }

  // Protected route: delete your own post
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  deletePost(@Req() req: Request, @Param('id') postId: string) {
    const user = req['user'] as { sub: string };
    return this.postsService.deletePost(postId, user.sub);
  }

  // Protected route: like a post
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard)
  @Post(':id/like')
  @HttpCode(HttpStatus.OK)
  likePost(@Req() req: Request, @Param('id') postId: string) {
    const user = req['user'] as { sub: string };
    return this.postsService.likePost(postId, user.sub);
  }

  // Protected route: unlike a post
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard)
  @Delete(':id/like')
  @HttpCode(HttpStatus.OK)
  unlikePost(@Req() req: Request, @Param('id') postId: string) {
    const user = req['user'] as { sub: string };
    return this.postsService.unlikePost(postId, user.sub);
  }

  // Protected route: comment on a post
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard)
  @Post(':id/comments')
  addComment(
    @Req() req: Request,
    @Param('id') postId: string,
    @Body() dto: CreateCommentDto,
  ) {
    const user = req['user'] as { sub: string };
    return this.postsService.addComment(postId, user.sub, dto);
  }
}