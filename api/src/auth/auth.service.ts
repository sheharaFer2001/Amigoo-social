import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import Redis from 'ioredis';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  // Connect to Redis to store and validate active refresh token hashes
  private readonly redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  // Helper method to mint a fresh Access + Refresh token pair and save the hash in Redis
  private async issueTokens(userId: string, username: string) {
    const payload = { sub: userId, username };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: process.env.JWT_ACCESS_SECRET,
      expiresIn: '15m',
    });

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: process.env.JWT_REFRESH_SECRET,
      expiresIn: '7d',
    });

    // Store hashed refresh token in Redis with a 7-day expiration (604,800 seconds)
    const refreshTokenHash = await argon2.hash(refreshToken);
    await this.redis.set(`refresh_token:${userId}`, refreshTokenHash, 'EX', 604800);

    return { accessToken, refreshToken };
  }

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: dto.email }, { username: dto.username }],
      },
    });

    if (existing) {
      throw new ConflictException('Username or email already in use');
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    return this.prisma.user.create({
      data: {
        username: dto.username,
        email: dto.email,
        passwordHash,
      },
      select: {
        id: true,
        username: true,
        email: true,
        createdAt: true,
      },
    });
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.issueTokens(user.id, user.username);

    return {
      ...tokens,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
      },
    };
  }

  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token missing');
    }

    try {
      // 1. Verify the refresh token JWT signature and expiration
      const payload = await this.jwtService.verifyAsync<{ sub: string; username: string }>(
        refreshToken,
        { secret: process.env.JWT_REFRESH_SECRET },
      );

      // 2. Fetch the stored refresh token hash from Redis
      const storedHash = await this.redis.get(`refresh_token:${payload.sub}`);
      if (!storedHash) {
        throw new UnauthorizedException('Session expired or revoked');
      }

      // 3. Compare the incoming cookie token against the Redis hash
      const isMatch = await argon2.verify(storedHash, refreshToken);
      if (!isMatch) {
        // Possible token reuse attack—revoke the user's session immediately
        await this.redis.del(`refresh_token:${payload.sub}`);
        throw new UnauthorizedException('Invalid refresh token');
      }

      // 4. Rotate tokens: issue a brand-new pair and overwrite the old Redis hash
      return this.issueTokens(payload.sub, payload.username);
    } catch {
      throw new UnauthorizedException('Could not refresh session');
    }
  }

  async logout(userId: string) {
    // Delete the refresh token from Redis so it can never be used again
    await this.redis.del(`refresh_token:${userId}`);
    return { message: 'Logged out successfully' };
  }

  async getProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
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
}