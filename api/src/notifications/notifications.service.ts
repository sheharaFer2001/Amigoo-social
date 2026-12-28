import {
  Injectable,
  MessageEvent,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { filter, interval, map, merge, Observable, Subject } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

interface CreateNotificationInput {
  type: NotificationType;
  recipientId: string;
  actorId: string;
  postId?: string;
}

interface NotificationStreamEvent {
  recipientId: string;
  payload: unknown;
}

@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly events$ = new Subject<NotificationStreamEvent>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async onModuleInit() {
    await this.redis.psubscribe('notifications:*', (channel, message) => {
      const recipientId = channel.slice('notifications:'.length);
      if (!recipientId) return;

      try {
        const payload = JSON.parse(message) as unknown;
        this.events$.next({ recipientId, payload });
      } catch {
        // Ignore malformed messages
      }
    });
  }

  streamForUser(userId: string): Observable<MessageEvent> {
    const notifications$ = this.events$.pipe(
      filter((event) => event.recipientId === userId),
      map(
        (event): MessageEvent => ({
          type: 'notification',
          data: event.payload as string | object,
        }),
      ),
    );

    const heartbeat$ = interval(25000).pipe(
      map(
        (): MessageEvent => ({
          type: 'ping',
          data: 'keep-alive',
        }),
      ),
    );

    return merge(notifications$, heartbeat$);
  }

  async create({ type, recipientId, actorId, postId }: CreateNotificationInput) {
    if (recipientId === actorId) {
      return null;
    }

    const notification = await this.prisma.notification.create({
      data: {
        type,
        recipientId,
        actorId,
        postId,
      },
      include: {
        actor: {
          select: {
            id: true,
            username: true,
            avatarKey: true,
          },
        },
        post: {
          select: {
            id: true,
            content: true,
          },
        },
      },
    });

    await this.redis.publish(`notifications:${recipientId}`, notification);
    return notification;
  }

  async getForUser(userId: string) {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { recipientId: userId },
        take: 30,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: {
            select: {
              id: true,
              username: true,
              avatarKey: true,
            },
          },
          post: {
            select: {
              id: true,
              content: true,
            },
          },
        },
      }),
      this.prisma.notification.count({
        where: {
          recipientId: userId,
          read: false,
        },
      }),
    ]);

    return { items, unreadCount };
  }

  async markAsRead(userId: string, notificationId: string) {
    const notification = await this.prisma.notification.findFirst({
      where: {
        id: notificationId,
        recipientId: userId,
      },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { read: true },
    });
  }

  async markAllAsRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: {
        recipientId: userId,
        read: false,
      },
      data: { read: true },
    });

    return { message: 'All notifications marked as read' };
  }
}
