import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, LessThanOrEqual, Repository } from 'typeorm';
import { Task } from '../task/task.entity';
import { NotificationsService } from './notifications.service';

@Injectable()
export class TaskReminderScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TaskReminderScheduler.name);
  private interval: NodeJS.Timeout | undefined;
  private checking = false;

  constructor(
    @InjectRepository(Task)
    private readonly tasks: Repository<Task>,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    void this.checkDueTasks();
    this.interval = setInterval(() => void this.checkDueTasks(), 60_000);
  }

  onModuleDestroy() {
    if (this.interval) clearInterval(this.interval);
  }

  private async checkDueTasks() {
    if (this.checking) return;
    this.checking = true;
    try {
      const timeZone =
        this.config.get<string>('NOTIFICATION_TIME_ZONE') ?? 'Asia/Dhaka';
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(new Date());
      const part = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((item) => item.type === type)?.value ?? '';
      if (Number(part('hour')) < 9) return;
      const today = `${part('year')}-${part('month')}-${part('day')}`;

      const dueTasks = await this.tasks.find({
        where: {
          deadline: LessThanOrEqual(today),
          status: In(['pending', 'in_progress']),
          reminderSentAt: IsNull(),
        },
        relations: { subject: { user: true } },
      });

      const tasksByUser = new Map<number, Task[]>();
      for (const task of dueTasks) {
        const userId = task.subject?.user?.id;
        if (!userId) continue;
        tasksByUser.set(userId, [...(tasksByUser.get(userId) ?? []), task]);
      }

      for (const [userId, userTasks] of tasksByUser) {
        const titles = userTasks.slice(0, 3).map((task) => task.title);
        const body =
          titles.join(', ') +
          (userTasks.length > titles.length
            ? ` and ${userTasks.length - titles.length} more`
            : '');
        const sent = await this.notifications.sendToUser(userId, {
          title:
            userTasks.length === 1
              ? 'A study task is due'
              : `${userTasks.length} study tasks are due`,
          body,
        });

        if (sent) {
          const sentAt = new Date();
          userTasks.forEach((task) => {
            task.reminderSentAt = sentAt;
          });
          await this.tasks.save(userTasks);
        }
      }
    } catch {
      this.logger.error('Could not check due tasks for push reminders.');
    } finally {
      this.checking = false;
    }
  }
}
