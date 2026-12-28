import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FeedQueryDto } from './dto/feed-query.dto';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class FeedService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService
  ) { }

  // Personalized Home Feed: posts from followed users + the user's own posts
  async getHomeFeed(userId: string, query: FeedQueryDto) {
    const limit = query.limit ?? 10;
    const isFirstPage = !query.cursor && limit === 10;
    const cacheKey = `feed:home:${userId}`;

    // 1. Check Redis first on the initial page load
    if (isFirstPage) {
      const cached = await this.redis.get<{ items: any[]; nextCursor: string | null }>(
        cacheKey,
      );
      if (cached) {
        return cached;
      }
    }

    // 2. Cache miss -> query PostgreSQL
    const followingRecords = await this.prisma.follow.findMany({
      where: { followerId: userId },
      select: { followingId: true },
    });

    const authorIds = [
      userId,
      ...followingRecords.map((record) => record.followingId),
    ];

    const posts = await this.prisma.post.findMany({
      where: {
        authorId: { in: authorIds },
      },
      take: limit + 1,
      ...(query.cursor && {
        cursor: { id: query.cursor },
        skip: 1,
      }),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        author: {
          select: { id: true, username: true, avatarKey: true },
        },
        media: {
          select: { id: true, objectKey: true, mimeType: true },
        },
        likes: {
          where: { userId },
          select: { userId: true },
        },
        _count: {
          select: { likes: true, comments: true },
        },
      },
    });

    let nextCursor: string | null = null;
    if (posts.length > limit) {
      posts.pop();
      nextCursor = posts[posts.length - 1].id;
    }

    const result = {
      items: posts.map(({ likes, ...post }) => ({
        ...post,
        likedByMe: likes.length > 0,
      })),
      nextCursor,
    };

    // 3. Save page 1 in Redis for 60 seconds
    if (isFirstPage) {
      await this.redis.set(cacheKey, result, 60);
    }

    return result;
  }

  // Public Profile Feed: all posts created by a specific username
  async getUserPosts(username: string, query: FeedQueryDto) {
    const limit = query.limit ?? 10;

    // Verify user exists first
    const targetUser = await this.prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });

    if (!targetUser) {
      throw new NotFoundException(`User @${username} not found`);
    }

    const posts = await this.prisma.post.findMany({
      where: { authorId: targetUser.id },
      take: limit + 1,
      ...(query.cursor && {
        cursor: { id: query.cursor },
        skip: 1,
      }),
      orderBy: [
        { createdAt: 'desc' },
        { id: 'desc' },
      ],
      include: {
        author: {
          select: {
            id: true,
            username: true,
            avatarKey: true,
          },
        },
        media: {
          select: {
            id: true,
            objectKey: true,
            mimeType: true,
          },
        },
        _count: {
          select: { likes: true, comments: true },
        },
      },
    });

    let nextCursor: string | null = null;
    if (posts.length > limit) {
      posts.pop();
      nextCursor = posts[posts.length - 1].id;
    }

    return {
      items: posts,
      nextCursor,
    };
  }
}