import { Body, Controller, Delete, Get, Param, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { User, UserRoleEnum } from 'prisma/__generated__';
import { Authorization } from 'src/auth/decorators/auth.decorator';
import { Authorizated } from 'src/auth/decorators/authorizated.decorator';
import { LessonService } from './lesson.service';
import { UpdateLessonDto } from './dto/update-lesson.dto';

@ApiTags('lesson')
@ApiCookieAuth('session')
@Controller('lesson')
export class LessonController {
  constructor(private readonly lessonService: LessonService) {}

  @Get('day/:dayId')
  @Authorization()
  async getLessonsByDay(@Param('dayId') dayId: string) {
    return this.lessonService.getLessonsByDay(dayId);
  }

  @Get('group/:groupId')
  @Authorization()
  async getLessonsByGroup(@Param('groupId') groupId: string) {
    return this.lessonService.getLessonsByGroup(groupId);
  }

  @Get(':lessonId')
  @Authorization()
  async getLessonById(@Param('lessonId') lessonId: string) {
    return this.lessonService.getLessonById(lessonId);
  }

  @Put(':lessonId')
  @Authorization(
    UserRoleEnum.ADMIN,
    UserRoleEnum.MODERATOR,
    UserRoleEnum.TEACHER,
  )
  async update(
    @Param('lessonId') lessonId: string,
    @Body() updateLessonDto: UpdateLessonDto,
    @Authorizated() user: User,
  ) {
    return this.lessonService.update(lessonId, updateLessonDto, user);
  }

  @Delete(':lessonId')
  @Authorization(
    UserRoleEnum.ADMIN,
    UserRoleEnum.MODERATOR,
    UserRoleEnum.TEACHER,
  )
  async remove(
    @Param('lessonId') lessonId: string,
    @Authorizated() user: User,
  ) {
    return this.lessonService.remove(lessonId, user);
  }
}
