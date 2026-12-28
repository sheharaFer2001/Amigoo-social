import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { MediaService } from './media.service';
import { PresignUploadDto } from './dto/predesign-upload.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  // Protected route: request a temporary presigned upload URL
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard)
  @Post('presign')
  presignUpload(@Req() req: Request, @Body() dto: PresignUploadDto) {
    const user = req['user'] as { sub: string };
    return this.mediaService.createPresignedUpload(user.sub, dto);
  }
}