import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Task } from '../task/task.entity';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { PushSubscription } from './push-subscription.entity';
import { TaskReminderScheduler } from './task-reminder.scheduler';

@Module({
  imports: [TypeOrmModule.forFeature([PushSubscription, Task]), AuthModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, TaskReminderScheduler],
})
export class NotificationsModule {}
