import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  SubscribePushDto,
  UnsubscribePushDto,
} from './dto/subscribe-push.dto';
import { NotificationsService } from './notifications.service';

type AuthenticatedRequest = Request & {
  user: { userId: number; email: string };
};

@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('vapid-public-key')
  getPublicKey() {
    return this.notifications.getPublicKey();
  }

  @Get('status')
  getStatus(
    @Req() request: AuthenticatedRequest,
    @Query('endpoint') endpoint?: string,
  ) {
    return this.notifications.getStatus(request.user.userId, endpoint);
  }

  @Post('subscribe')
  subscribe(
    @Req() request: AuthenticatedRequest,
    @Body() body: SubscribePushDto,
  ) {
    return this.notifications.subscribe(request.user.userId, body);
  }

  @Delete('subscribe')
  unsubscribe(
    @Req() request: AuthenticatedRequest,
    @Body() body: UnsubscribePushDto,
  ) {
    return this.notifications.unsubscribe(request.user.userId, body.endpoint);
  }
}
