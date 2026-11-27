import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  ParseIntPipe,
  Query,
} from '@nestjs/common';

import { TaskService } from './task.service';
import { CreateTaskDto } from './create-task.dto';
import { UpdateTaskDto } from './update-task.dto';

@Controller('tasks')
export class TaskController {
  constructor(private readonly taskService: TaskService) {}

  // Get all tasks
  @Get()
  findAll() {
    return this.taskService.findAll();
  }

  // Get tasks by subject ID
  @Get('subject/:subjectId')
findBySubject(
  @Param('subjectId', ParseIntPipe) subjectId: number,
  @Query('userId', ParseIntPipe) userId: number,
) {
  return this.taskService.findBySubject(subjectId, userId);
}

  // Create a task
  @Post()
  create(@Body() data: CreateTaskDto) {
    return this.taskService.create(data);
  }

  // Update a task
  @Patch(':id')
update(
  @Param('id', ParseIntPipe) id: number,
  @Query('userId', ParseIntPipe) userId: number,
  @Body() data: UpdateTaskDto,
) {
  return this.taskService.update(id, userId, data);
}

  // Delete a task
  @Delete(':id')
remove(
  @Param('id', ParseIntPipe) id: number,
  @Query('userId', ParseIntPipe) userId: number,
) {
  return this.taskService.remove(id, userId);
}
}