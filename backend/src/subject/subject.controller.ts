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
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import { SubjectService } from './subject.service';
import { CreateSubjectDto } from './create-subject.dto';
import { UpdateSubjectDto } from './update-subject.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

type AuthenticatedRequest = Request & {
  user: { userId: number; email: string };
};

@UseGuards(JwtAuthGuard)
@Controller('subjects')
export class SubjectController {
  constructor(private readonly subjectService: SubjectService) {}
  @Get()
  findAll(@Req() request: AuthenticatedRequest) {
    return this.subjectService.findByUser(request.user.userId);
  }

  @Post()
  create(
    @Body() data: CreateSubjectDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.subjectService.create(data, request.user.userId);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: UpdateSubjectDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const subject = await this.subjectService.update(
      id,
      request.user.userId,
      data,
    );

    if (!subject) {
      throw new NotFoundException('Subject not found');
    }

    return subject;
  }

  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    const result = await this.subjectService.remove(
      id,
      request.user.userId,
    );

    if (!result) {
      throw new NotFoundException('Subject not found');
    }

    return { message: 'Subject deleted successfully' };
  }
}
