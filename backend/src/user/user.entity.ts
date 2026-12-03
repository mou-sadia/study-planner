import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { Subject } from '../subject/subject.entity';
@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  name: string;

  @Column({ unique: true })
  email: string;
@Column({
  type: 'varchar',
  length: 255,
  nullable: true,
  select: false,
})
password: string | null;

  @OneToMany(() => Subject, (subject) => subject.user)
  subjects: Subject[];
}
