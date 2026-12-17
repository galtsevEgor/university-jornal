import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { User, UserRoleEnum } from 'prisma/__generated__';
import { CreateSubjectInstanceDto } from './dto/create-subject-instance.dto';
import { UpdateSubjectInstanceDto } from './dto/update-subject-instance.dto';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class SubjectInstanceService {
  constructor(private readonly prismaService: PrismaService) {}

  public async create(
    dto: CreateSubjectInstanceDto,
    actor: Pick<User, 'id' | 'role'>,
  ) {
    if (!dto.lessonEvenId && !dto.lessonOddId) {
      throw new BadRequestException(
        'At least one of lessonEvenId or lessonOddId must be provided',
      );
    }

    const subject = await this.prismaService.subject.findUnique({
      where: { id: dto.subjectId },
      select: { id: true, teacherId: true },
    });
    if (!subject) {
      throw new NotFoundException(
        `Subject with ID "${dto.subjectId}" not found`,
      );
    }
    if (actor.role === UserRoleEnum.TEACHER && subject.teacherId !== actor.id) {
      throw new ForbiddenException(
        'Teachers can only create instances for their own subjects',
      );
    }

    if (dto.lessonEvenId) {
      const lessonEven = await this.prismaService.lesson.findUnique({
        where: { id: dto.lessonEvenId },
        select: { id: true },
      });
      if (!lessonEven) {
        throw new NotFoundException(
          `Lesson with ID "${dto.lessonEvenId}" not found`,
        );
      }
    }

    if (dto.lessonOddId) {
      const lessonOdd = await this.prismaService.lesson.findUnique({
        where: { id: dto.lessonOddId },
        select: { id: true },
      });
      if (!lessonOdd) {
        throw new NotFoundException(
          `Lesson with ID "${dto.lessonOddId}" not found`,
        );
      }
    }

    return await this.prismaService.subjectInstance.create({
      data: {
        subject: {
          connect: { id: dto.subjectId },
        },
        isPermanent: dto.isPermanent,
        lessonEven: dto.lessonEvenId
          ? { connect: { id: dto.lessonEvenId } }
          : undefined,
        lessonOdd: dto.lessonOddId
          ? { connect: { id: dto.lessonOddId } }
          : undefined,
      },
    });
  }

  public async findAll() {
    return await this.prismaService.subjectInstance.findMany({
      include: { subject: true, lessonEven: true, lessonOdd: true },
    });
  }

  public async findOne(id: string) {
    const instance = await this.prismaService.subjectInstance.findUnique({
      where: { id },
      include: { subject: true, lessonEven: true, lessonOdd: true },
    });
    if (!instance) {
      throw new NotFoundException(`SubjectInstance with ID "${id}" not found`);
    }
    return instance;
  }

  public async update(
    id: string,
    dto: UpdateSubjectInstanceDto,
    actor: Pick<User, 'id' | 'role'>,
  ) {
    const existing = await this.prismaService.subjectInstance.findUnique({
      where: { id },
      include: { subject: { select: { id: true, teacherId: true } } },
    });
    if (!existing) {
      throw new NotFoundException(`SubjectInstance with ID "${id}" not found`);
    }
    if (
      actor.role === UserRoleEnum.TEACHER &&
      existing.subject.teacherId !== actor.id
    ) {
      throw new ForbiddenException(
        'Teachers can only update instances for their own subjects',
      );
    }

    const nextLessonEvenId =
      dto.lessonEvenId !== undefined ? dto.lessonEvenId : existing.lessonEvenId;
    const nextLessonOddId =
      dto.lessonOddId !== undefined ? dto.lessonOddId : existing.lessonOddId;
    if (!nextLessonEvenId && !nextLessonOddId) {
      throw new BadRequestException(
        'At least one of lessonEvenId or lessonOddId must remain linked',
      );
    }

    if (dto.lessonEvenId) {
      const lessonEven = await this.prismaService.lesson.findUnique({
        where: { id: dto.lessonEvenId },
        select: { id: true },
      });
      if (!lessonEven) {
        throw new NotFoundException(
          `Lesson with ID "${dto.lessonEvenId}" not found`,
        );
      }
    }

    if (dto.lessonOddId) {
      const lessonOdd = await this.prismaService.lesson.findUnique({
        where: { id: dto.lessonOddId },
        select: { id: true },
      });
      if (!lessonOdd) {
        throw new NotFoundException(
          `Lesson with ID "${dto.lessonOddId}" not found`,
        );
      }
    }

    return await this.prismaService.subjectInstance.update({
      where: { id },
      data: {
        isPermanent: dto.isPermanent,
        lessonEven:
          dto.lessonEvenId !== undefined
            ? dto.lessonEvenId
              ? { connect: { id: dto.lessonEvenId } }
              : { disconnect: true }
            : undefined,
        lessonOdd:
          dto.lessonOddId !== undefined
            ? dto.lessonOddId
              ? { connect: { id: dto.lessonOddId } }
              : { disconnect: true }
            : undefined,
      },
    });
  }

  public async remove(id: string, actor: Pick<User, 'id' | 'role'>) {
    const existing = await this.prismaService.subjectInstance.findUnique({
      where: { id },
      include: { subject: { select: { id: true, teacherId: true } } },
    });
    if (!existing) {
      throw new NotFoundException(`SubjectInstance with ID "${id}" not found`);
    }
    if (
      actor.role === UserRoleEnum.TEACHER &&
      existing.subject.teacherId !== actor.id
    ) {
      throw new ForbiddenException(
        'Teachers can only delete instances for their own subjects',
      );
    }

    return await this.prismaService.subjectInstance.delete({
      where: { id },
    });
  }
}
