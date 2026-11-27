import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Task } from './task.entity';
import { Subject } from '../subject/subject.entity';
import { TaskService } from './task.service';
import { TaskController } from './task.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Task, Subject])],
  controllers: [TaskController],
  providers: [TaskService],
})
export class TaskModule {}