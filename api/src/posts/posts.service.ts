import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreatePostDto } from './dto/create-post.dto';
import { CreateCommentDto } from './dto/create-comment.dto';

@Injectable()
export class PostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly notifications: NotificationsService,
  ) {}

  // Create a new post (with optional attached media keys)
  async createPost(authorId: string, dto: CreatePostDto) {
    const post = await this.prisma.post.create({
      data: {
        authorId,
        content: dto.content,
        // If mediaKeys were provided, create linked Media rows in the same transaction
        ...(dto.mediaKeys?.length && {
          media: {
            create: dto.mediaKeys.map((key) => ({
              uploaderId: authorId,
              objectKey: key,
              mimeType: key.endsWith('.png')
                ? 'image/png'
                : key.endsWith('.webp')
                  ? 'image/webp'
                  : 'image/jpeg',
            })),
          },
        }),
      },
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

    await this.redis.invalidateHomeFeed(authorId);
    return post;
  }

  // Fetch a single post with its author, counts, and chronological comments
  async getPostById(postId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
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
        comments: {
          orderBy: { createdAt: 'asc' }, // Oldest comments first
          include: {
            author: {
              select: {
                id: true,
                username: true,
                avatarKey: true,
              },
            },
          },
        },
        _count: {
          select: { likes: true, comments: true },
        },
      },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    return post;
  }

  // Delete a post (only allowed if the requester is the author)
  async deletePost(postId: string, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { id: true, authorId: true },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    // Permission check: block anyone else from deleting this post
    if (post.authorId !== userId) {
      throw new ForbiddenException('You can only delete your own posts');
    }

    await this.prisma.post.delete({ where: { id: postId } });
    await this.redis.invalidateHomeFeed(userId);
    return { message: 'Post deleted successfully' };
  }

  // Like a post
  async likePost(postId: string, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { id: true, authorId: true },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    // Check composite primary key (userId_postId) to prevent duplicate likes
    const existingLike = await this.prisma.like.findUnique({
      where: {
        userId_postId: { userId, postId },
      },
    });

    if (existingLike) {
      throw new ConflictException('You already liked this post');
    }

    await this.prisma.like.create({
      data: { userId, postId },
    });

    await this.notifications.create({
      type: 'LIKE',
      recipientId: post.authorId,
      actorId: userId,
      postId,
    });

    await this.redis.invalidateHomeFeed(userId);
    return { message: 'Post liked' };
  }

  // Unlike a post
  async unlikePost(postId: string, userId: string) {
    const existingLike = await this.prisma.like.findUnique({
      where: {
        userId_postId: { userId, postId },
      },
    });

    if (!existingLike) {
      throw new NotFoundException('You have not liked this post');
    }

    await this.prisma.like.delete({
      where: {
        userId_postId: { userId, postId },
      },
    });

    await this.redis.invalidateHomeFeed(userId);
    return { message: 'Post unliked' };
  }

  // Add a comment to a post
  async addComment(postId: string, authorId: string, dto: CreateCommentDto) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { id: true, authorId: true },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const comment = await this.prisma.comment.create({
      data: {
        postId,
        authorId,
        content: dto.content,
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            avatarKey: true,
          },
        },
      },
    });

    await this.notifications.create({
      type: 'COMMENT',
      recipientId: post.authorId,
      actorId: authorId,
      postId,
    });

    await this.redis.invalidateHomeFeed(authorId);
    return comment;
  }
}