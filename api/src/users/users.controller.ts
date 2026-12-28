import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}


  @UseGuards(JwtAuthGuard)
  @Get('suggestions')
  getSuggestions(@Req() req: Request) {
    const user = req['user'] as { sub: string };
    return this.usersService.getSuggestions(user.sub);
  }

  // Public route: view anyone's profile by username (e.g., GET /users/shehara)
  @UseGuards(OptionalJwtAuthGuard)
  @Get(':username')
  getPublicProfile(@Param('username') username: string) {
    return this.usersService.getPublicProfile(username);
  }

  // Protected route: update your own bio
  @UseGuards(JwtAuthGuard)
  @Patch('me')
  updateMyProfile(@Req() req: Request, @Body() dto: UpdateProfileDto) {
    const user = req['user'] as { sub: string };
    return this.usersService.updateProfile(user.sub, dto);
  }

  // Protected route: follow a user by their UUID
  @UseGuards(JwtAuthGuard)
  @Post(':id/follow')
  @HttpCode(HttpStatus.OK)
  followUser(@Req() req: Request, @Param('id') targetUserId: string) {
    const user = req['user'] as { sub: string };
    return this.usersService.followUser(user.sub, targetUserId);
  }

  // Protected route: unfollow a user by their UUID
  @UseGuards(JwtAuthGuard)
  @Delete(':id/follow')
  @HttpCode(HttpStatus.OK)
  unfollowUser(@Req() req: Request, @Param('id') targetUserId: string) {
    const user = req['user'] as { sub: string };
    return this.usersService.unfollowUser(user.sub, targetUserId);
  }
}