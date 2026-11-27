
import {Controller,Get,Post,Body,Param,Patch,Delete,ParseIntPipe,NotFoundException,} from '@nestjs/common';

import { UserService } from './user.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
 create(@Body() data: CreateUserDto) {
  return this.userService.create(data);
}

  @Get()
  findAll() {
    return this.userService.findAll();
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    const user = await this.userService.findOne(id);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  @Patch(':id')
async update(
  @Param('id', ParseIntPipe) id: number,
  @Body() data: UpdateUserDto,
) {
  const user = await this.userService.update(id, data);

  if (!user) {
    throw new NotFoundException('User not found');
  }

  return user;
}

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    const deleted = await this.userService.remove(id);

    if (!deleted) {
      throw new NotFoundException('User not found');
    }

    return { message: 'User deleted successfully' };
  }
}
