import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { User, UserRoleEnum } from 'prisma/__generated__';
import { Authorization } from 'src/auth/decorators/auth.decorator';
import { Authorizated } from 'src/auth/decorators/authorizated.decorator';
import { SubjectInstanceService } from './subject-instance.service';
import { CreateSubjectInstanceDto } from './dto/create-subject-instance.dto';
import { UpdateSubjectInstanceDto } from './dto/update-subject-instance.dto';

@ApiTags('subject-instance')
@ApiCookieAuth('session')
@Controller('subject-instance')
export class SubjectInstanceController {
  constructor(
    private readonly subjectInstanceService: SubjectInstanceService,
  ) {}

  @Post('')
  @Authorization(
    UserRoleEnum.ADMIN,
    UserRoleEnum.MODERATOR,
    UserRoleEnum.TEACHER,
  )
  create(@Body() dto: CreateSubjectInstanceDto, @Authorizated() user: User) {
    return this.subjectInstanceService.create(dto, user);
  }

  @Get('')
  @Authorization()
  findAll() {
    return this.subjectInstanceService.findAll();
  }

  @Get(':id')
  @Authorization()
  findOne(@Param('id') id: string) {
    return this.subjectInstanceService.findOne(id);
  }

  @Patch(':id')
  @Authorization(
    UserRoleEnum.ADMIN,
    UserRoleEnum.MODERATOR,
    UserRoleEnum.TEACHER,
  )
  update(
    @Param('id') id: string,
    @Body() dto: UpdateSubjectInstanceDto,
    @Authorizated() user: User,
  ) {
    return this.subjectInstanceService.update(id, dto, user);
  }

  @Delete(':id')
  @Authorization(
    UserRoleEnum.ADMIN,
    UserRoleEnum.MODERATOR,
    UserRoleEnum.TEACHER,
  )
  remove(@Param('id') id: string, @Authorizated() user: User) {
    return this.subjectInstanceService.remove(id, user);
  }
}
