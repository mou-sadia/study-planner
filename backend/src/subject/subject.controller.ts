import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  ParseIntPipe,
  NotFoundException,
  Query,
} from '@nestjs/common';

import { SubjectService } from './subject.service';
import { CreateSubjectDto } from './create-subject.dto';
import { UpdateSubjectDto } from './update-subject.dto';

@Controller('subjects')
export class SubjectController {
  constructor(private readonly subjectService: SubjectService) {}
@Get()
findAll() {
  return this.subjectService.findAll();
}

 @Get('user/:userId')
findByUser(@Param('userId', ParseIntPipe) userId: number) {
  return this.subjectService.findByUser(userId);
}
  @Post()
  create(@Body() data: CreateSubjectDto) {
    return this.subjectService.create(data);
  }

  @Patch(':id')
async update(
  @Param('id', ParseIntPipe) id: number,
  @Query('userId', ParseIntPipe) userId: number,
  @Body() data: UpdateSubjectDto,
) {
  const subject = await this.subjectService.update(id, userId, data);

  if (!subject) {
    throw new NotFoundException('Subject not found');
  }

  return subject;
}
  @Delete(':id')
async remove(
  @Param('id', ParseIntPipe) id: number,
  @Query('userId', ParseIntPipe) userId: number,
) {
  const result = await this.subjectService.remove(id, userId);

  if (!result) {
    throw new NotFoundException('Subject not found');
  }

  return {
    message: 'Subject deleted successfully',
  };
}
}