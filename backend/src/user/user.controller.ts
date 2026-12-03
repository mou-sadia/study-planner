
import {
  Controller,
  Get,
  Body,
  Param,
  Patch,
  Delete,
  ParseIntPipe,
  NotFoundException,
  ForbiddenException,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import { UserService } from './user.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

type AuthenticatedRequest = Request & {
  user: { userId: number; email: string };
};

@UseGuards(JwtAuthGuard)
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  async findAll(@Req() request: AuthenticatedRequest) {
    const user = await this.userService.findOne(request.user.userId);
    if (!user) throw new NotFoundException('User not found');
    return this.toPublicUser(user);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    this.assertOwnUser(id, request.user.userId);
    const user = await this.userService.findOne(id);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.toPublicUser(user);
  }

  @Patch(':id')
async update(
  @Param('id', ParseIntPipe) id: number,
  @Body() data: UpdateUserDto,
    @Req() request: AuthenticatedRequest,
) {
    this.assertOwnUser(id, request.user.userId);
  const user = await this.userService.update(id, data);

  if (!user) {
    throw new NotFoundException('User not found');
  }

    return this.toPublicUser(user);
}

  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    this.assertOwnUser(id, request.user.userId);
    const deleted = await this.userService.remove(id);

    if (!deleted) {
      throw new NotFoundException('User not found');
    }

    return { message: 'User deleted successfully' };
  }

  private assertOwnUser(id: number, authenticatedUserId: number): void {
    if (id !== authenticatedUserId) {
      throw new ForbiddenException('You can only access your own account');
    }
  }

  private toPublicUser(user: { id: number; name: string; email: string }) {
    return { id: user.id, name: user.name, email: user.email };
  }
}
