import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import { TaskService } from './task.service';
import { CreateTaskDto } from './create-task.dto';
import { UpdateTaskDto } from './update-task.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

type AuthenticatedRequest = Request & {
  user: { userId: number; email: string };
};

@UseGuards(JwtAuthGuard)
@Controller('tasks')
export class TaskController {
  constructor(private readonly taskService: TaskService) {}

  // Get all tasks
  @Get()
  findAll(@Req() request: AuthenticatedRequest) {
    return this.taskService.findAll(request.user.userId);
  }

  // Get tasks by subject ID
  @Get('subject/:subjectId')
findBySubject(
  @Param('subjectId', ParseIntPipe) subjectId: number,
    @Req() request: AuthenticatedRequest,
) {
    return this.taskService.findBySubject(subjectId, request.user.userId);
}

  // Create a task
  @Post()
  create(
    @Body() data: CreateTaskDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.taskService.create(data, request.user.userId);
  }

  // Update a task
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: UpdateTaskDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.taskService.update(id, request.user.userId, data);
  }

  // Delete a task
  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.taskService.remove(id, request.user.userId);
  }
}
