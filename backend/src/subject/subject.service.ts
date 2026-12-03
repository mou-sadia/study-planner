import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Subject } from './subject.entity';
import { CreateSubjectDto } from './create-subject.dto';
import { UpdateSubjectDto } from './update-subject.dto';
import { User } from '../user/user.entity';
import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class SubjectService {
  constructor(
    @InjectRepository(Subject)
    private readonly subjectRepository: Repository<Subject>,
    @InjectRepository(User)
private readonly userRepository: Repository<User>,) {}

async findByUser(userId: number): Promise<Subject[]> {
  return this.subjectRepository.find({
    where: {
      user: {
        id: userId,
      },
    },
  });
}
  async create(data: CreateSubjectDto, userId: number): Promise<Subject> {
  const user = await this.userRepository.findOneBy({
    id: userId,
  });

  if (!user) {
    throw new NotFoundException('User not found');
  }

  const subject = this.subjectRepository.create({
    name: data.name,
    courseCode: data.courseCode,
    examDate: data.examDate,
    priority: data.priority,
    user: user,
  });

  return this.subjectRepository.save(subject);
}
 async update(
  id: number,
  userId: number,
  data: UpdateSubjectDto,
): Promise<Subject | null> {

  const subject = await this.subjectRepository.findOne({
    where: {
      id: id,
      user: {
        id: userId,
      },
    },
  });

  if (!subject) {
    return null;
  }

  Object.assign(subject, data);

  return this.subjectRepository.save(subject);
}

async remove(id: number, userId: number): Promise<boolean> {
  const subject = await this.subjectRepository.findOne({
    where: {
      id: id,
      user: {
        id: userId,
      },
    },
  });

  if (!subject) {
    return false;
  }

  await this.subjectRepository.remove(subject);
  return true;
}
}
