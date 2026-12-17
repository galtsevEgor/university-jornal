import { Body, Controller, Delete, Get, Param, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { UserRoleEnum } from 'prisma/__generated__';
import { Authorization } from 'src/auth/decorators/auth.decorator';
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

  @Get(':lessonId')
  @Authorization()
  async getLessonsById(@Param('lessonId') groupId: string) {
    return this.lessonService.getLessonsByGroup(groupId);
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
  ) {
    return this.lessonService.update(lessonId, updateLessonDto);
  }

  @Delete(':lessonId')
  @Authorization(
    UserRoleEnum.ADMIN,
    UserRoleEnum.MODERATOR,
    UserRoleEnum.TEACHER,
  )
  async remove(@Param('lessonId') lessonId: string) {
    return this.lessonService.remove(lessonId);
  }
}
