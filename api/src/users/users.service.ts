import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { RedisService } from '../redis/redis.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly notifications: NotificationsService,
  ) {}


  async getSuggestions(userId: string) {
    const following = await this.prisma.follow.findMany({
      where: { followerId: userId },
      select: { followingId: true },
    });

    const excludedIds = [userId, ...following.map((f) => f.followingId)];

    return this.prisma.user.findMany({
      where: {
        id: { notIn: excludedIds },
      },
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        username: true,
        bio: true,
        avatarKey: true,
      },
    });
  }


  // Fetch a public user profile by username, including follower/following/post counts
  async getPublicProfile(username: string) {
    const user = await this.prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        bio: true,
        avatarKey: true,
        createdAt: true,
        // Prisma _count computes relationship totals in SQL efficiently
        _count: {
          select: {
            followers: true,
            following: true,
            posts: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`User @${username} not found`);
    }

    return user;
  }

  // Update the currently logged-in user's profile
 // Update the currently logged-in user's profile (bio and/or avatar)
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.bio !== undefined && { bio: dto.bio }),
        ...(dto.avatarKey !== undefined && { avatarKey: dto.avatarKey }),
      },
      select: {
        id: true,
        username: true,
        email: true,
        bio: true,
        avatarKey: true,
        createdAt: true,
      },
    });
  }
  // Follow another user
  async followUser(followerId: string, targetUserId: string) {
    // Prevent users from following themselves
    if (followerId === targetUserId) {
      throw new BadRequestException('You cannot follow yourself');
    }

    // Verify the target user actually exists
    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    });

    if (!targetUser) {
      throw new NotFoundException('Target user not found');
    }

    // Check if the follow relationship already exists
    const existingFollow = await this.prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId,
          followingId: targetUserId,
        },
      },
    });

    if (existingFollow) {
      throw new ConflictException('You are already following this user');
    }

    // Save the follow record
    await this.prisma.follow.create({
      data: {
        followerId,
        followingId: targetUserId,
      },
    });

    await this.notifications.create({
      type: 'FOLLOW',
      recipientId: targetUserId,
      actorId: followerId,
    });

    await this.redis.invalidateHomeFeed(followerId);
    return { message: 'Followed user successfully' };
  }

  // Unfollow a user
  async unfollowUser(followerId: string, targetUserId: string) {
    const existingFollow = await this.prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId,
          followingId: targetUserId,
        },
      },
    });

    if (!existingFollow) {
      throw new NotFoundException('You are not following this user');
    }

    await this.prisma.follow.delete({
      where: {
        followerId_followingId: {
          followerId,
          followingId: targetUserId,
        },
      },
    });

    await this.redis.invalidateHomeFeed(followerId);
    return { message: 'Unfollowed user successfully' };
  }
}