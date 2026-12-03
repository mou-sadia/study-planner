import { Test, TestingModule } from '@nestjs/testing';
import { TaskService } from './task.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task } from './task.entity';
import { Subject } from '../subject/subject.entity';

describe('TaskService', () => {
  let service: TaskService;
  const taskRepository = {
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    remove: jest.fn(),
  };
  const subjectRepository = { findOne: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TaskService,
        {
          provide: getRepositoryToken(Task),
          useValue: taskRepository as unknown as Repository<Task>,
        },
        {
          provide: getRepositoryToken(Subject),
          useValue: subjectRepository as unknown as Repository<Subject>,
        },
      ],
    }).compile();

    service = module.get<TaskService>(TaskService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('only creates a task under a subject owned by the signed-in user', async () => {
    const subject = { id: 4 } as Subject;
    const task = { title: 'Review chapter' } as Task;
    subjectRepository.findOne.mockResolvedValue(subject);
    taskRepository.create.mockReturnValue(task);
    taskRepository.save.mockResolvedValue(task);

    await service.create({ title: 'Review chapter', subjectId: 4 }, 9);

    expect(subjectRepository.findOne).toHaveBeenCalledWith({
      where: { id: 4, user: { id: 9 } },
    });
  });
});
