import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FeedQueryDto } from './dto/feed-query.dto';

@Injectable()
export class FeedService {
  constructor(private readonly prisma: PrismaService) {}

  // Personalized Home Feed: posts from followed users + the user's own posts
  async getHomeFeed(userId: string, query: FeedQueryDto) {
    const limit = query.limit ?? 10;

    // 1. Find all user IDs that the current user follows
    const followingRecords = await this.prisma.follow.findMany({
      where: { followerId: userId },
      select: { followingId: true },
    });

    // Include the user's own ID so they also see their own posts in their home feed
    const authorIds = [
      userId,
      ...followingRecords.map((record) => record.followingId),
    ];

    // 2. Fetch "limit + 1" posts so we know whether a next page exists
    const posts = await this.prisma.post.findMany({
      where: {
        authorId: { in: authorIds },
      },
      take: limit + 1,
      // If a cursor was provided, start right after that post ID
      ...(query.cursor && {
        cursor: { id: query.cursor },
        skip: 1, // Skip the cursor post itself so it isn't returned twice
      }),
      orderBy: [
        { createdAt: 'desc' }, // Newest posts first
        { id: 'desc' },        // Tie-breaker if two posts share the exact same millisecond
      ],
      include: {
        author: {
          select: {
            id: true,
            username: true,
            avatarKey: true,
          },
        },
        // Check if the current logged-in user liked each post
        likes: {
          where: { userId },
          select: { userId: true },
        },
        _count: {
          select: { likes: true, comments: true },
        },
      },
    });

    // 3. Determine if there is another page and extract the nextCursor
    let nextCursor: string | null = null;
    if (posts.length > limit) {
      const extraItem = posts.pop(); // Remove the extra (limit + 1) item
      nextCursor = posts[posts.length - 1].id;
    }

    // 4. Format each post with a clean "likedByMe" boolean instead of a raw likes array
    const items = posts.map(({ likes, ...post }) => ({
      ...post,
      likedByMe: likes.length > 0,
    }));

    return {
      items,
      nextCursor,
    };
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