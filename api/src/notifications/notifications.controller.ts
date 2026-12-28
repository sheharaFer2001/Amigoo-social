import {
  Controller,
  Get,
  MessageEvent,
  Param,
  Patch,
  Req,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Observable } from 'rxjs';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { NotificationsService } from './notifications.service';

@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @SkipThrottle()
  @Sse('stream')
  stream(@Req() req: Request): Observable<MessageEvent> {
    const user = req['user'] as { sub: string };
    return this.notificationsService.streamForUser(user.sub);
  }

  @Get()
  getForUser(@Req() req: Request) {
    const user = req['user'] as { sub: string };
    return this.notificationsService.getForUser(user.sub);
  }

  @Patch('read-all')
  markAllAsRead(@Req() req: Request) {
    const user = req['user'] as { sub: string };
    return this.notificationsService.markAllAsRead(user.sub);
  }

  @Patch(':id/read')
  markAsRead(@Req() req: Request, @Param('id') id: string) {
    const user = req['user'] as { sub: string };
    return this.notificationsService.markAsRead(user.sub, id);
  }
}
