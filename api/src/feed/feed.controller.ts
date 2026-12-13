import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { FeedService } from './feed.service';
import { FeedQueryDto } from './dto/feed-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('feed')
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  // Protected route: personalized home feed for the logged-in user
  // Example: GET /feed/home?limit=5&cursor=<postId>
  @UseGuards(JwtAuthGuard)
  @Get('home')
  getHomeFeed(@Req() req: Request, @Query() query: FeedQueryDto) {
    const user = req['user'] as { sub: string };
    return this.feedService.getHomeFeed(user.sub, query);
  }

  // Public route: all posts by a specific user
  // Example: GET /feed/user/alex?limit=10
  @Get('user/:username')
  getUserPosts(
    @Param('username') username: string,
    @Query() query: FeedQueryDto,
  ) {
    return this.feedService.getUserPosts(username, query);
  }
}