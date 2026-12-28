import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  public readonly client = new Redis(
    process.env.REDIS_URL || 'redis://localhost:6379',
  );
  private subscriber: Redis | null = null;

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }

  async set(key: string, value: unknown, ttlSeconds = 60): Promise<void> {
    await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  }

  async del(...keys: string[]): Promise<void> {
    if (keys.length > 0) {
      await this.client.del(...keys);
    }
  }

  // Delete a user's home feed cache
  async invalidateHomeFeed(userId: string): Promise<void> {
    await this.client.del(`feed:home:${userId}`);
  }

  async publish(channel: string, payload: unknown): Promise<void> {
    await this.client.publish(channel, JSON.stringify(payload));
  }

  async psubscribe(
    pattern: string,
    onMessage: (channel: string, message: string) => void,
  ): Promise<void> {
    if (!this.subscriber) {
      this.subscriber = this.client.duplicate();
      this.subscriber.on('pmessage', (_pattern, channel, message) => {
        onMessage(channel, message);
      });
    }
    await this.subscriber.psubscribe(pattern);
  }

  async onModuleDestroy() {
    if (this.subscriber) {
      await this.subscriber.quit();
    }
    await this.client.quit();
  }
}