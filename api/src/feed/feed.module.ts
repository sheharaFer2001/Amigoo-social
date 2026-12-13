import { Module } from '@nestjs/common';
import { FeedService } from './feed.service';
import { FeedController } from './feed.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  // Import AuthModule so @UseGuards(JwtAuthGuard) works on /feed/home
  imports: [AuthModule],
  controllers: [FeedController],
  providers: [FeedService],
})
export class FeedModule {}