import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Task } from './task.entity';
import { Subject } from '../subject/subject.entity';
import { CreateTaskDto } from './create-task.dto';
import { UpdateTaskDto } from './update-task.dto';

@Injectable()
export class TaskService {
  constructor(
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,

    @InjectRepository(Subject)
    private readonly subjectRepository: Repository<Subject>,
  ) {}

  // Get all tasks
  async findAll(userId: number): Promise<Task[]> {
    return this.taskRepository.find({
      where: { subject: { user: { id: userId } } },
      relations: { subject: true },
    });
  }

  // Get tasks by subject
 async findBySubject(
  subjectId: number,
  userId: number,
): Promise<Task[]> {
  return this.taskRepository.find({
    where: {
      subject: {
        id: subjectId,
        user: {
          id: userId,
        },
      },
    },
    relations: {
      subject: true,
    },
  });
}

  // Create a new task
  async create(data: CreateTaskDto, userId: number): Promise<Task> {
    const subject = await this.subjectRepository.findOne({
      where: { id: data.subjectId, user: { id: userId } },
    });

    if (!subject) {
      throw new NotFoundException('Subject not found');
    }

    const task = this.taskRepository.create({
      title: data.title,
      description: data.description,
      deadline: data.deadline,
      priority: data.priority,
      status: data.status,
      subject: subject,
    });

    return this.taskRepository.save(task);
  }

  // Update a task
 async update(
  id: number,
  userId: number,
  data: UpdateTaskDto,
): Promise<Task> {
  const task = await this.taskRepository.findOne({
    where: {
      id,
      subject: {
        user: {
          id: userId,
        },
      },
    },
  });

  if (!task) {
    throw new NotFoundException('Task not found');
  }

  const deadlineChanged =
    data.deadline !== undefined && data.deadline !== task.deadline;
  const reopened = data.status !== undefined && data.status !== 'completed';
  Object.assign(task, data);
  if (
    deadlineChanged ||
    reopened
  ) {
    task.reminderSentAt = null;
  }

  return this.taskRepository.save(task);
}
  // Delete a task
  async remove(id: number, userId: number): Promise<void> {
  const task = await this.taskRepository.findOne({
    where: {
      id,
      subject: {
        user: {
          id: userId,
        },
      },
    },
  });

  if (!task) {
    throw new NotFoundException('Task not found');
  }

  await this.taskRepository.remove(task);
}
}
