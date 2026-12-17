import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRoleEnum } from 'prisma/__generated__';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateSubjectDto } from './dto/create-subject.dto';
import { UpdateSubjectDto } from './dto/update-subject.dto';

@Injectable()
export class SubjectService {
  constructor(private readonly prismaService: PrismaService) {}

  async create(dto: CreateSubjectDto) {
    const teacher = await this.prismaService.user.findUnique({
      where: { id: dto.teacherId },
    });

    if (!teacher || teacher.role !== UserRoleEnum.TEACHER) {
      throw new BadRequestException(
        'Teacher not found or user is not a teacher',
      );
    }

    return await this.prismaService.subject.create({
      data: {
        name: dto.name,
        type: dto.type,
        teacher: {
          connect: { id: dto.teacherId },
        },
      },
    });
  }

  async findAll() {
    return await this.prismaService.subject.findMany({
      include: { teacher: { select: { id: true, displayName: true } } },
    });
  }

  async findOne(id: string) {
    const subject = await this.prismaService.subject.findUnique({
      where: { id },
      include: { teacher: { select: { id: true, displayName: true } } },
    });
    if (!subject) {
      throw new NotFoundException(`Subject with ID "${id}" not found`);
    }
    return subject;
  }

  async update(id: string, dto: UpdateSubjectDto) {
    const subject = await this.prismaService.subject.findUnique({
      where: { id },
    });
    if (!subject) {
      throw new NotFoundException(`Subject with ID "${id}" not found`);
    }
    if (dto.teacherId) {
      const teacher = await this.prismaService.user.findUnique({
        where: { id: dto.teacherId },
      });
      if (!teacher || teacher.role !== UserRoleEnum.TEACHER) {
        throw new BadRequestException(
          'Teacher not found or user is not a teacher',
        );
      }
    }
    return await this.prismaService.subject.update({
      where: { id },
      data: {
        name: dto.name,
        type: dto.type,
        teacher: dto.teacherId ? { connect: { id: dto.teacherId } } : undefined,
      },
    });
  }

  async delete(id: string) {
    const subject = await this.prismaService.subject.findUnique({
      where: { id },
    });
    if (!subject) {
      throw new NotFoundException(`Subject with ID "${id}" not found`);
    }
    return await this.prismaService.subject.delete({
      where: { id },
    });
  }
}
