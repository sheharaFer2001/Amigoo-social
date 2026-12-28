import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from './prisma/prisma.service';
import Redis from 'ioredis';

@Controller()
export class AppController {
  private readonly redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

  constructor(private readonly prisma: PrismaService) {}

  @SkipThrottle()
  @Get('health')
  async checkHealth() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      const pong = await this.redis.ping();

      return {
        status: 'ok',
        database: 'connected',
        redis: pong === 'PONG' ? 'connected' : 'error',
      };
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        message: 'Database or Redis check failed',
      });
    }
  }
}