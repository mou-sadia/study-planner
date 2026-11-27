import {Entity,PrimaryGeneratedColumn,Column,ManyToOne,
  JoinColumn,OneToMany,} from 'typeorm';
import { User } from '../user/user.entity';
import { Task } from '../task/task.entity';

@Entity('subjects')
export class Subject {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  name: string;

  @Column({ length: 30 })
  courseCode: string;

  @Column({ type: 'date', nullable: true })
  examDate: string | null;

  @Column({
    type: 'varchar',
    length: 10,
    default: 'medium',
  })
  priority: string;

  @ManyToOne(() => User, (user) => user.subjects, {
  onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @OneToMany(() => Task, (task) => task.subject)
tasks: Task[];
}
