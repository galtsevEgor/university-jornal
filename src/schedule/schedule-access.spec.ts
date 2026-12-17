import {
  INestApplication,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import {
  AuthMethodEnum,
  SubjectTypeEnum,
  UserRoleEnum,
} from 'prisma/__generated__';
import { AuthController } from 'src/auth/auth.controller';
import { AuthService } from 'src/auth/auth.service';
import { AuthGuard } from 'src/auth/guard/auth.guard';
import { RolesGuard } from 'src/auth/guard/roles.guard';
import { GroupController } from 'src/group/group.controller';
import { GroupService } from 'src/group/group.service';
import { LessonController } from 'src/lesson/lesson.controller';
import { LessonService } from 'src/lesson/lesson.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { ScheduleService } from 'src/schedule/schedule.service';
import { SubjectController } from 'src/subject/subject.controller';
import { SubjectService } from 'src/subject/subject.service';
import { SubjectInstanceController } from 'src/subject-instance/subject-instance.controller';
import { SubjectInstanceService } from 'src/subject-instance/subject-instance.service';
import { UserService } from 'src/user/user.service';

describe('Schedule API verifiable data access & authorization', () => {
  let app: INestApplication;

  const users = {
    student: {
      id: 'student-1',
      email: 'student@example.com',
      password: '$argon2id$hashed-student-password',
      displayName: 'Student One',
      picture: '',
      role: UserRoleEnum.STUDENT,
      isVerified: true,
      isTwoFactorEnabled: false,
      method: AuthMethodEnum.CREDENTIALS,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    teacherA: {
      id: 'teacher-a',
      email: 'teachera@example.com',
      password: '$argon2id$hashed-teachera-password',
      displayName: 'Teacher A',
      picture: '',
      role: UserRoleEnum.TEACHER,
      isVerified: true,
      isTwoFactorEnabled: false,
      method: AuthMethodEnum.CREDENTIALS,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    teacherB: {
      id: 'teacher-b',
      email: 'teacherb@example.com',
      password: '$argon2id$hashed-teacherb-password',
      displayName: 'Teacher B',
      picture: '',
      role: UserRoleEnum.TEACHER,
      isVerified: true,
      isTwoFactorEnabled: false,
      method: AuthMethodEnum.CREDENTIALS,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    moderator: {
      id: 'moderator-1',
      email: 'mod@example.com',
      password: '$argon2id$hashed-mod-password',
      displayName: 'Moderator One',
      picture: '',
      role: UserRoleEnum.MODERATOR,
      isVerified: true,
      isTwoFactorEnabled: false,
      method: AuthMethodEnum.CREDENTIALS,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    admin: {
      id: 'admin-1',
      email: 'admin@example.com',
      password: '$argon2id$hashed-admin-password',
      displayName: 'Admin One',
      picture: '',
      role: UserRoleEnum.ADMIN,
      isVerified: true,
      isTwoFactorEnabled: false,
      method: AuthMethodEnum.CREDENTIALS,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
  };

  type SubjectRecord = {
    id: string;
    name: string;
    type: SubjectTypeEnum;
    teacherId: string;
  };

  type InstanceRecord = {
    id: string;
    subjectId: string;
    isPermanent: boolean;
    lessonEvenId: string | null;
    lessonOddId: string | null;
  };

  let subjectsDb: Map<string, SubjectRecord>;
  let lessonsDb: Map<string, { id: string; position: number; dayId: string }>;
  let instancesDb: Map<string, InstanceRecord>;
  let nextInstanceSeq = 1;

  const userList = Object.values(users);

  const resetState = () => {
    subjectsDb = new Map([
      [
        'subj-a',
        {
          id: 'subj-a',
          name: 'Algorithms',
          type: SubjectTypeEnum.LECTURE,
          teacherId: users.teacherA.id,
        },
      ],
      [
        'subj-b',
        {
          id: 'subj-b',
          name: 'Databases',
          type: SubjectTypeEnum.LAB,
          teacherId: users.teacherB.id,
        },
      ],
    ]);

    lessonsDb = new Map([
      ['lesson-a', { id: 'lesson-a', position: 1, dayId: 'day-1' }],
      ['lesson-b', { id: 'lesson-b', position: 2, dayId: 'day-1' }],
      ['lesson-empty', { id: 'lesson-empty', position: 3, dayId: 'day-1' }],
    ]);

    instancesDb = new Map([
      [
        'inst-a',
        {
          id: 'inst-a',
          subjectId: 'subj-a',
          isPermanent: false,
          lessonEvenId: 'lesson-a',
          lessonOddId: null,
        },
      ],
      [
        'inst-b',
        {
          id: 'inst-b',
          subjectId: 'subj-b',
          isPermanent: false,
          lessonEvenId: 'lesson-b',
          lessonOddId: null,
        },
      ],
    ]);
    nextInstanceSeq = 1;
  };

  const applySelect = (
    record: Record<string, any>,
    select?: Record<string, boolean>,
  ) => {
    if (!select) return { ...record };
    const result: Record<string, any> = {};
    for (const [key, enabled] of Object.entries(select)) {
      if (enabled) result[key] = record[key];
    }
    return result;
  };

  const buildLessonResult = (
    lesson: { id: string; position: number; dayId: string },
    include?: any,
  ) => {
    const result: Record<string, any> = { ...lesson };
    if (include?.evenWeek) {
      const even = Array.from(instancesDb.values()).filter(
        (item) => item.lessonEvenId === lesson.id,
      );
      result.evenWeek = even.map((item) =>
        include.evenWeek?.include?.subject
          ? { ...item, subject: subjectsDb.get(item.subjectId) }
          : { ...item },
      );
    }
    if (include?.oddWeek) {
      const odd = Array.from(instancesDb.values()).filter(
        (item) => item.lessonOddId === lesson.id,
      );
      result.oddWeek = odd.map((item) =>
        include.oddWeek?.include?.subject
          ? { ...item, subject: subjectsDb.get(item.subjectId) }
          : { ...item },
      );
    }
    return result;
  };

  const mockPrisma: any = {
    user: {
      findUnique: jest.fn(async ({ where }: any) => {
        if (where.id) {
          return userList.find((u) => u.id === where.id) ?? null;
        }
        if (where.email) {
          return userList.find((u) => u.email === where.email) ?? null;
        }
        return null;
      }),
    },
    group: {
      delete: jest.fn(async ({ where }: any) => ({ id: where.id })),
      findUnique: jest.fn(async ({ where, include }: any) => {
        if (where.id !== 'grp-1') return null;
        return {
          id: 'grp-1',
          name: 'CS-101',
          schedule: include?.schedule
            ? { id: 'sched-1', groupId: 'grp-1' }
            : undefined,
          students: include?.students
            ? [
                applySelect(
                  users.student,
                  typeof include.students === 'object'
                    ? include.students.select
                    : undefined,
                ),
              ]
            : undefined,
        };
      }),
    },
    subject: {
      findUnique: jest.fn(async ({ where }: any) => {
        return subjectsDb.get(where.id) ?? null;
      }),
      findMany: jest.fn(async ({ where, select }: any) => {
        const ids: string[] = where?.id?.in ?? [];
        return ids
          .map((id) => subjectsDb.get(id))
          .filter((item): item is SubjectRecord => Boolean(item))
          .map((item) => applySelect(item, select));
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const current = subjectsDb.get(where.id);
        if (!current) return null;
        const updated: SubjectRecord = {
          ...current,
          name: data.name ?? current.name,
          type: data.type ?? current.type,
          teacherId: data.teacher?.connect?.id ?? current.teacherId,
        };
        subjectsDb.set(where.id, updated);
        return updated;
      }),
    },
    lesson: {
      findMany: jest.fn(async ({ where }: any) =>
        where.day.schedule.groupId === 'grp-1' ? [...lessonsDb.values()] : [],
      ),
      findUnique: jest.fn(async ({ where, include }: any) => {
        const lesson = lessonsDb.get(where.id);
        if (!lesson) return null;
        return buildLessonResult(lesson, include);
      }),
    },
    subjectInstance: {
      findUnique: jest.fn(async ({ where, include }: any) => {
        const instance = instancesDb.get(where.id);
        if (!instance) return null;
        const result: Record<string, any> = { ...instance };
        if (include?.subject) {
          const subject = subjectsDb.get(instance.subjectId);
          result.subject = subject
            ? applySelect(subject, include.subject.select)
            : null;
        }
        return result;
      }),
      create: jest.fn(async ({ data }: any) => {
        const created: InstanceRecord = {
          id: `inst-new-${nextInstanceSeq++}`,
          subjectId: data.subject.connect.id,
          isPermanent: data.isPermanent,
          lessonEvenId: data.lessonEven?.connect?.id ?? null,
          lessonOddId: data.lessonOdd?.connect?.id ?? null,
        };
        instancesDb.set(created.id, created);
        return created;
      }),
      createMany: jest.fn(async ({ data }: any) => {
        for (const item of data) {
          const created: InstanceRecord = {
            id: `inst-new-${nextInstanceSeq++}`,
            subjectId: item.subjectId,
            isPermanent: item.isPermanent,
            lessonEvenId: item.lessonEvenId ?? null,
            lessonOddId: item.lessonOddId ?? null,
          };
          instancesDb.set(created.id, created);
        }
        return { count: data.length };
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const current = instancesDb.get(where.id);
        if (!current) return null;
        const updated: InstanceRecord = {
          ...current,
          isPermanent:
            data.isPermanent !== undefined
              ? data.isPermanent
              : current.isPermanent,
          lessonEvenId:
            data.lessonEven !== undefined
              ? (data.lessonEven.connect?.id ?? null)
              : current.lessonEvenId,
          lessonOddId:
            data.lessonOdd !== undefined
              ? (data.lessonOdd.connect?.id ?? null)
              : current.lessonOddId,
        };
        instancesDb.set(where.id, updated);
        return updated;
      }),
      delete: jest.fn(async ({ where }: any) => {
        const current = instancesDb.get(where.id);
        instancesDb.delete(where.id);
        return current;
      }),
      deleteMany: jest.fn(async ({ where }: any) => {
        const orList: Array<{ lessonEvenId?: string; lessonOddId?: string }> =
          where?.OR ?? [];
        let deleted = 0;
        for (const [id, item] of Array.from(instancesDb.entries())) {
          const matches = orList.some(
            (cond) =>
              (cond.lessonEvenId && item.lessonEvenId === cond.lessonEvenId) ||
              (cond.lessonOddId && item.lessonOddId === cond.lessonOddId),
          );
          if (matches) {
            instancesDb.delete(id);
            deleted++;
          }
        }
        return { count: deleted };
      }),
    },
    $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) =>
      cb(mockPrisma),
    ),
  };

  const mockUserService = {
    findById: jest.fn(async (id: string) => {
      const user = userList.find((u) => u.id === id);
      if (!user) {
        throw new NotFoundException('User not found');
      }
      return user;
    }),
    findByEmail: jest.fn(async (email: string) => {
      return userList.find((u) => u.email === email) ?? null;
    }),
    create: jest.fn(
      async (
        email: string,
        _password: string,
        displayName: string,
        role: UserRoleEnum,
        picture: string,
        method: AuthMethodEnum,
        isVerified: boolean,
      ) => ({
        id: 'new-user-1',
        email,
        password: '$argon2id$hashed-new-password',
        displayName,
        role,
        picture,
        method,
        isVerified,
        isTwoFactorEnabled: false,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      }),
    ),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        AuthController,
        GroupController,
        LessonController,
        SubjectController,
        SubjectInstanceController,
      ],
      providers: [
        AuthService,
        GroupService,
        LessonService,
        SubjectService,
        SubjectInstanceService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: UserService, useValue: mockUserService },
        { provide: ScheduleService, useValue: { create: jest.fn() } },
        {
          provide: ConfigService,
          useValue: { getOrThrow: jest.fn(() => 'session') },
        },
        AuthGuard,
        RolesGuard,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    app.use((req: any, _res: any, next: () => void) => {
      const userId = req.headers['x-test-user-id'];
      req.session = {
        userId: typeof userId === 'string' ? userId : undefined,
        save: (cb: (err?: Error) => void) => cb(),
        destroy: (cb: (err?: Error) => void) => cb(),
      };
      next();
    });
    await app.init();
  });

  beforeEach(() => {
    resetState();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Unauthorized access & stale sessions', () => {
    it('rejects unauthenticated schedule mutations and group reads with 401', async () => {
      await request(app.getHttpServer()).get('/group/grp-1').expect(401);
      await request(app.getHttpServer())
        .put('/lesson/lesson-a')
        .send({ subjectInstancesEven: ['subj-a'] })
        .expect(401);
      await request(app.getHttpServer()).delete('/lesson/lesson-a').expect(401);
      await request(app.getHttpServer())
        .post('/subject-instance')
        .send({
          subjectId: 'subj-a',
          isPermanent: false,
          lessonEvenId: 'lesson-a',
        })
        .expect(401);
      await request(app.getHttpServer())
        .patch('/subject/subj-a')
        .send({ name: 'Updated' })
        .expect(401);
    });

    it('returns 401 (not 404) when session references a deleted user', async () => {
      await request(app.getHttpServer())
        .get('/group/grp-1')
        .set('x-test-user-id', 'deleted-user-id')
        .expect(401);
    });
  });

  describe('Self-registration role boundary (POST /auth/register)', () => {
    it('forbids self-registration with privileged roles (ADMIN, MODERATOR, TEACHER)', async () => {
      for (const role of [
        UserRoleEnum.ADMIN,
        UserRoleEnum.MODERATOR,
        UserRoleEnum.TEACHER,
      ]) {
        await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            name: 'Escalator',
            email: `esc-${role.toLowerCase()}@example.com`,
            role,
            password: 'password123',
            passwordRepeat: 'password123',
          })
          .expect(403);
      }

      expect(mockUserService.create).not.toHaveBeenCalled();
    });

    it('allows self-registration without role, assigns STUDENT, and omits password', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'Fresh Student',
          email: 'fresh@example.com',
          password: 'password123',
          passwordRepeat: 'password123',
        })
        .expect(200);

      expect(res.body.user).toMatchObject({
        email: 'fresh@example.com',
        role: UserRoleEnum.STUDENT,
      });
      expect(res.body.user).not.toHaveProperty('password');
      expect(mockUserService.create).toHaveBeenCalledWith(
        'fresh@example.com',
        'password123',
        'Fresh Student',
        UserRoleEnum.STUDENT,
        '',
        AuthMethodEnum.CREDENTIALS,
        false,
      );
    });
  });

  describe('Group student projection safety (GET /group/:id)', () => {
    it('allows authenticated STUDENT to read group without exposing student password hashes', async () => {
      const res = await request(app.getHttpServer())
        .get('/group/grp-1')
        .set('x-test-user-id', users.student.id)
        .expect(200);

      expect(res.body.id).toBe('grp-1');
      expect(res.body.students).toHaveLength(1);
      expect(res.body.students[0]).toMatchObject({
        id: users.student.id,
        role: UserRoleEnum.STUDENT,
      });
      expect(res.body.students[0]).not.toHaveProperty('email');
      expect(res.body.students[0]).not.toHaveProperty('password');
      expect(res.body.students[0]).not.toHaveProperty('isTwoFactorEnabled');
    });
  });

  it('uses the group ID for deletion and restricts it to approved roles', async () => {
    await request(app.getHttpServer())
      .delete('/group/grp-1')
      .set('x-test-user-id', users.student.id)
      .expect(403);
    expect(mockPrisma.group.delete).not.toHaveBeenCalled();
    await request(app.getHttpServer())
      .delete('/group/grp-1')
      .set('x-test-user-id', users.admin.id)
      .expect(200);
    expect(mockPrisma.group.delete).toHaveBeenCalledWith({
      where: { id: 'grp-1' },
    });
  });

  it('distinguishes a single lesson from a group timetable', async () => {
    const get = (path: string) =>
      request(app.getHttpServer())
        .get(path)
        .set('x-test-user-id', users.student.id);
    const lesson = await get('/lesson/lesson-a').expect(200);
    expect(lesson.body.id).toBe('lesson-a');
    await get('/lesson/missing').expect(404);
    const group = await get('/lesson/group/grp-1').expect(200);
    expect(group.body.map((l: { id: string }) => l.id)).toContain('lesson-a');
  });

  describe('Lesson RBAC, teacher ownership, and schedule validation', () => {
    it('forbids STUDENT from updating or clearing lessons with 403', async () => {
      await request(app.getHttpServer())
        .put('/lesson/lesson-a')
        .set('x-test-user-id', users.student.id)
        .send({ subjectInstancesEven: ['subj-a'] })
        .expect(403);

      await request(app.getHttpServer())
        .delete('/lesson/lesson-a')
        .set('x-test-user-id', users.student.id)
        .expect(403);
    });

    it('forbids TEACHER from assigning another teacher subject or overwriting another teacher lesson', async () => {
      await request(app.getHttpServer())
        .put('/lesson/lesson-empty')
        .set('x-test-user-id', users.teacherA.id)
        .send({ subjectInstancesEven: ['subj-b'] })
        .expect(403);

      await request(app.getHttpServer())
        .put('/lesson/lesson-b')
        .set('x-test-user-id', users.teacherA.id)
        .send({ subjectInstancesEven: ['subj-a'] })
        .expect(403);

      await request(app.getHttpServer())
        .delete('/lesson/lesson-b')
        .set('x-test-user-id', users.teacherA.id)
        .expect(403);
    });

    it('rejects unknown subject IDs in lesson update with 400', async () => {
      await request(app.getHttpServer())
        .put('/lesson/lesson-empty')
        .set('x-test-user-id', users.admin.id)
        .send({ subjectInstancesEven: ['non-existent-subject'] })
        .expect(400);
    });

    it('allows TEACHER to update and clear lessons containing only their own subjects', async () => {
      const putRes = await request(app.getHttpServer())
        .put('/lesson/lesson-a')
        .set('x-test-user-id', users.teacherA.id)
        .send({
          subjectInstancesEven: ['subj-a'],
          subjectInstancesOdd: ['subj-a'],
        })
        .expect(200);

      expect(putRes.body.evenWeek).toHaveLength(1);
      expect(putRes.body.oddWeek).toHaveLength(1);
      expect(putRes.body.evenWeek[0].isPermanent).toBe(true);

      const delRes = await request(app.getHttpServer())
        .delete('/lesson/lesson-a')
        .set('x-test-user-id', users.teacherA.id)
        .expect(200);

      expect(delRes.body.evenWeek).toEqual([]);
      expect(delRes.body.oddWeek).toEqual([]);
    });

    it('allows ADMIN and MODERATOR to modify or clear any lesson regardless of subject owner', async () => {
      await request(app.getHttpServer())
        .put('/lesson/lesson-b')
        .set('x-test-user-id', users.moderator.id)
        .send({ subjectInstancesEven: ['subj-a'] })
        .expect(200);

      await request(app.getHttpServer())
        .delete('/lesson/lesson-b')
        .set('x-test-user-id', users.admin.id)
        .expect(200);
    });
  });

  describe('SubjectInstance RBAC, teacher ownership, and slot validation', () => {
    it('forbids STUDENT from mutating subject instances with 403', async () => {
      await request(app.getHttpServer())
        .post('/subject-instance')
        .set('x-test-user-id', users.student.id)
        .send({
          subjectId: 'subj-a',
          isPermanent: false,
          lessonEvenId: 'lesson-empty',
        })
        .expect(403);
    });

    it('forbids TEACHER from creating, updating, or deleting instances of another teacher subject', async () => {
      await request(app.getHttpServer())
        .post('/subject-instance')
        .set('x-test-user-id', users.teacherA.id)
        .send({
          subjectId: 'subj-b',
          isPermanent: false,
          lessonEvenId: 'lesson-empty',
        })
        .expect(403);

      await request(app.getHttpServer())
        .patch('/subject-instance/inst-b')
        .set('x-test-user-id', users.teacherA.id)
        .send({ isPermanent: true })
        .expect(403);

      await request(app.getHttpServer())
        .delete('/subject-instance/inst-b')
        .set('x-test-user-id', users.teacherA.id)
        .expect(403);
    });

    it('rejects orphan subject instance without lessonEvenId or lessonOddId with 400 and missing ID with 404', async () => {
      await request(app.getHttpServer())
        .post('/subject-instance')
        .set('x-test-user-id', users.teacherA.id)
        .send({
          subjectId: 'subj-a',
          isPermanent: false,
        })
        .expect(400);

      await request(app.getHttpServer())
        .get('/subject-instance/missing-id')
        .set('x-test-user-id', users.student.id)
        .expect(404);
    });

    it('allows TEACHER to create, patch, and delete instances for their own subject', async () => {
      const created = await request(app.getHttpServer())
        .post('/subject-instance')
        .set('x-test-user-id', users.teacherA.id)
        .send({
          subjectId: 'subj-a',
          isPermanent: false,
          lessonEvenId: 'lesson-empty',
        })
        .expect(201);

      const updated = await request(app.getHttpServer())
        .patch(`/subject-instance/${created.body.id}`)
        .set('x-test-user-id', users.teacherA.id)
        .send({ isPermanent: true })
        .expect(200);

      expect(updated.body.isPermanent).toBe(true);
      expect(updated.body.lessonEvenId).toBe('lesson-empty');

      await request(app.getHttpServer())
        .delete(`/subject-instance/${created.body.id}`)
        .set('x-test-user-id', users.teacherA.id)
        .expect(200);
    });
  });

  describe('Subject teacher assignment validation (PATCH /subject/:id)', () => {
    it('rejects assigning a non-TEACHER user on subject update with 400', async () => {
      await request(app.getHttpServer())
        .patch('/subject/subj-a')
        .set('x-test-user-id', users.admin.id)
        .send({ teacherId: users.student.id })
        .expect(400);
    });

    it('allows ADMIN to reassign a subject to another TEACHER with 200', async () => {
      const res = await request(app.getHttpServer())
        .patch('/subject/subj-a')
        .set('x-test-user-id', users.admin.id)
        .send({ teacherId: users.teacherB.id })
        .expect(200);

      expect(res.body.teacherId).toBe(users.teacherB.id);
    });
  });
});
