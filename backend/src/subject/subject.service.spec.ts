import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SubjectService } from './subject.service';
import { Subject } from './subject.entity';
import { User } from '../user/user.entity';

describe('SubjectService', () => {
  let service: SubjectService;
  const subjectRepository = { create: jest.fn(), save: jest.fn(), find: jest.fn() };
  const userRepository = { findOneBy: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubjectService,
        {
          provide: getRepositoryToken(Subject),
          useValue: subjectRepository as unknown as Repository<Subject>,
        },
        {
          provide: getRepositoryToken(User),
          useValue: userRepository as unknown as Repository<User>,
        },
      ],
    }).compile();

    service = module.get<SubjectService>(SubjectService);
  });

  it('uses the authenticated user when creating a subject', async () => {
    const user = { id: 9 } as User;
    const subject = { name: 'Biology', user } as Subject;
    userRepository.findOneBy.mockResolvedValue(user);
    subjectRepository.create.mockReturnValue(subject);
    subjectRepository.save.mockResolvedValue(subject);

    await service.create(
      { name: 'Biology', courseCode: 'BIO101' },
      9,
    );

    expect(userRepository.findOneBy).toHaveBeenCalledWith({ id: 9 });
  });
});
