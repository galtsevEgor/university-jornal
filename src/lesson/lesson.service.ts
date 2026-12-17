import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { User, UserRoleEnum } from 'prisma/__generated__';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';

@Injectable()
export class LessonService {
  constructor(private readonly prismaService: PrismaService) {}

  public async create(createLessonDto: CreateLessonDto) {
    const dayWithLesson = await this.prismaService.dayOfWeek.findUnique({
      where: { id: createLessonDto.dayId },
      include: {
        lessons: {
          where: { position: createLessonDto.position },
        },
      },
    });

    if (!dayWithLesson) {
      throw new NotFoundException('Day of week not found');
    }

    if (dayWithLesson.lessons.length > 0) {
      throw new ConflictException(
        'Lesson with this position already exists in this day',
      );
    }

    return this.prismaService.lesson.create({
      data: {
        position: createLessonDto.position,
        day: { connect: { id: createLessonDto.dayId } },
      },
    });
  }

  public async getLessonById(lessonId: string) {
    const lesson = await this.prismaService.lesson.findUnique({
      where: { id: lessonId },
    });
    if (!lesson) {
      throw new NotFoundException(`Lesson not found`);
    }

    return lesson;
  }

  public async getLessonsByGroup(groupId: string) {
    return this.prismaService.lesson.findMany({
      where: { day: { schedule: { groupId } } },
      include: {
        evenWeek: true,
        oddWeek: true,
      },
    });
  }

  public async getLessonsByDay(dayId: string) {
    return this.prismaService.lesson.findMany({
      where: { dayId },
      include: {
        evenWeek: {
          include: { subject: true },
        },
        oddWeek: {
          include: { subject: true },
        },
      },
      orderBy: { position: 'asc' },
    });
  }

  public async update(
    lessonId: string,
    updateLessonDto: UpdateLessonDto,
    actor: Pick<User, 'id' | 'role'>,
  ) {
    const existingLesson = await this.prismaService.lesson.findUnique({
      where: { id: lessonId },
      include: {
        evenWeek: { include: { subject: true } },
        oddWeek: { include: { subject: true } },
      },
    });

    if (!existingLesson) {
      throw new NotFoundException('Lesson not found');
    }

    if (actor.role === UserRoleEnum.TEACHER) {
      const existingInstances = [
        ...existingLesson.evenWeek,
        ...existingLesson.oddWeek,
      ];
      const hasForeignInstance = existingInstances.some(
        (instance) => instance.subject.teacherId !== actor.id,
      );
      if (hasForeignInstance) {
        throw new ForbiddenException(
          'Teachers can only modify lessons containing their own subjects',
        );
      }
    }

    const evenIds = updateLessonDto.subjectInstancesEven ?? [];
    const oddIds = updateLessonDto.subjectInstancesOdd ?? [];
    const uniqueSubjectIds = Array.from(new Set([...evenIds, ...oddIds]));

    if (uniqueSubjectIds.length > 0) {
      const subjects = await this.prismaService.subject.findMany({
        where: { id: { in: uniqueSubjectIds } },
        select: { id: true, teacherId: true },
      });

      if (subjects.length !== uniqueSubjectIds.length) {
        throw new BadRequestException(
          'One or more referenced subjects do not exist',
        );
      }

      if (
        actor.role === UserRoleEnum.TEACHER &&
        subjects.some((subject) => subject.teacherId !== actor.id)
      ) {
        throw new ForbiddenException(
          'Teachers can only assign their own subjects',
        );
      }
    }

    const sortedEven = [...evenIds].sort();
    const sortedOdd = [...oddIds].sort();
    const isPermanent =
      sortedEven.length > 0 &&
      sortedEven.length === sortedOdd.length &&
      sortedEven.every((id, index) => id === sortedOdd[index]);

    return this.prismaService.$transaction(async (prisma) => {
      await prisma.subjectInstance.deleteMany({
        where: {
          OR: [{ lessonEvenId: lessonId }, { lessonOddId: lessonId }],
        },
      });

      if (evenIds.length > 0) {
        const evenInstances = evenIds.map((subjectId) => ({
          subjectId,
          isPermanent,
          lessonEvenId: lessonId,
        }));
        await prisma.subjectInstance.createMany({ data: evenInstances });
      }

      if (oddIds.length > 0) {
        const oddInstances = oddIds.map((subjectId) => ({
          subjectId,
          isPermanent,
          lessonOddId: lessonId,
        }));
        await prisma.subjectInstance.createMany({ data: oddInstances });
      }

      return prisma.lesson.findUnique({
        where: { id: lessonId },
        include: {
          evenWeek: true,
          oddWeek: true,
        },
      });
    });
  }

  public async getLessonWithSubjects(lessonId: string) {
    return this.prismaService.lesson.findUnique({
      where: { id: lessonId },
      include: {
        evenWeek: true,
        oddWeek: true,
      },
    });
  }

  public async remove(lessonId: string, actor: Pick<User, 'id' | 'role'>) {
    const existingLesson = await this.prismaService.lesson.findUnique({
      where: { id: lessonId },
      include: {
        evenWeek: { include: { subject: true } },
        oddWeek: { include: { subject: true } },
      },
    });

    if (!existingLesson) {
      throw new NotFoundException('Lesson not found');
    }

    if (actor.role === UserRoleEnum.TEACHER) {
      const existingInstances = [
        ...existingLesson.evenWeek,
        ...existingLesson.oddWeek,
      ];
      const hasForeignInstance = existingInstances.some(
        (instance) => instance.subject.teacherId !== actor.id,
      );
      if (hasForeignInstance) {
        throw new ForbiddenException(
          'Teachers can only clear lessons containing their own subjects',
        );
      }
    }

    await this.prismaService.subjectInstance.deleteMany({
      where: {
        OR: [{ lessonEvenId: lessonId }, { lessonOddId: lessonId }],
      },
    });
    return this.getLessonWithSubjects(lessonId);
  }
}
