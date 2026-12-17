import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { UserRoleEnum } from 'prisma/__generated__';
import { Authorization } from 'src/auth/decorators/auth.decorator';
import { SubjectService } from './subject.service';
import { CreateSubjectDto } from './dto/create-subject.dto';
import { UpdateSubjectDto } from './dto/update-subject.dto';

@ApiTags('subject')
@ApiCookieAuth('session')
@Controller('subject')
export class SubjectController {
  constructor(private readonly subjectService: SubjectService) {}

  @Post('')
  @Authorization(UserRoleEnum.ADMIN, UserRoleEnum.MODERATOR)
  async create(@Body() createSubjectDto: CreateSubjectDto) {
    return await this.subjectService.create(createSubjectDto);
  }

  @Get('')
  @Authorization()
  async findAll() {
    return await this.subjectService.findAll();
  }

  @Get(':id')
  @Authorization()
  async findOne(@Param('id') id: string) {
    return await this.subjectService.findOne(id);
  }

  @Patch(':id')
  @Authorization(UserRoleEnum.ADMIN, UserRoleEnum.MODERATOR)
  async update(
    @Param('id') id: string,
    @Body() updateSubjectDto: UpdateSubjectDto,
  ) {
    return await this.subjectService.update(id, updateSubjectDto);
  }

  @Delete(':id')
  @Authorization(UserRoleEnum.ADMIN, UserRoleEnum.MODERATOR)
  async remove(@Param('id') id: string) {
    return await this.subjectService.delete(id);
  }
}
