import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AuthMethodEnum, UserRoleEnum } from 'prisma/__generated__';
import { AuthGuard } from './guard/auth.guard';
import { RolesGuard } from './guard/roles.guard';
import { GroupController } from 'src/group/group.controller';
import { GroupService } from 'src/group/group.service';
import { UserController } from 'src/user/user.controller';
import { UserService } from 'src/user/user.service';

describe('RBAC HTTP integration', () => {
  let app: INestApplication;

  const studentUser = {
    id: 'student-1',
    email: 'student@example.com',
    displayName: 'Student Demo',
    picture: '',
    role: UserRoleEnum.STUDENT,
    isVerified: true,
    isTwoFactorEnabled: false,
    method: AuthMethodEnum.CREDENTIALS,
  };

  const adminUser = {
    id: 'admin-1',
    email: 'admin@example.com',
    displayName: 'Admin Demo',
    picture: '',
    role: UserRoleEnum.ADMIN,
    isVerified: true,
    isTwoFactorEnabled: false,
    method: AuthMethodEnum.CREDENTIALS,
  };

  const mockUserService = {
    findById: jest.fn(async (id: string) => {
      if (id === studentUser.id) return studentUser;
      if (id === adminUser.id) return adminUser;
      return null;
    }),
    findMany: jest.fn(async () => [
      {
        id: adminUser.id,
        email: adminUser.email,
        displayName: adminUser.displayName,
        picture: adminUser.picture,
        role: adminUser.role,
        isVerified: adminUser.isVerified,
        method: adminUser.method,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ]),
  };

  const mockGroupService = {
    findMany: jest.fn(async () => [{ id: 'grp-1', name: 'CS-101' }]),
    findById: jest.fn(async (id: string) => ({ id, name: 'CS-101' })),
    create: jest.fn(async (dto: { name: string }) => ({
      id: 'grp-2',
      name: dto.name,
    })),
    patchGroup: jest.fn(async (id: string, dto: { name?: string }) => ({
      id,
      name: dto.name ?? 'CS-101',
    })),
    delete: jest.fn(async (id: string) => ({ id, name: 'CS-101' })),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [GroupController, UserController],
      providers: [
        { provide: UserService, useValue: mockUserService },
        { provide: GroupService, useValue: mockGroupService },
        AuthGuard,
        RolesGuard,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use((req: any, _res: any, next: () => void) => {
      const userId = req.headers['x-test-user-id'];
      req.session = typeof userId === 'string' ? { userId } : {};
      next();
    });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects unauthenticated GET /group with 401', async () => {
    await request(app.getHttpServer()).get('/group').expect(401);
  });

  it('allows authenticated STUDENT to GET /group with 200', async () => {
    const res = await request(app.getHttpServer())
      .get('/group')
      .set('x-test-user-id', studentUser.id)
      .expect(200);

    expect(res.body).toEqual([{ id: 'grp-1', name: 'CS-101' }]);
  });

  it('forbids STUDENT from POST /group with 403', async () => {
    await request(app.getHttpServer())
      .post('/group')
      .set('x-test-user-id', studentUser.id)
      .send({ name: 'CS-102' })
      .expect(403);
  });

  it('allows ADMIN to POST /group with 200', async () => {
    const res = await request(app.getHttpServer())
      .post('/group')
      .set('x-test-user-id', adminUser.id)
      .send({ name: 'CS-102' })
      .expect(200);

    expect(res.body).toEqual({ id: 'grp-2', name: 'CS-102' });
  });

  it('forbids STUDENT from GET /users with 403', async () => {
    await request(app.getHttpServer())
      .get('/users')
      .set('x-test-user-id', studentUser.id)
      .expect(403);
  });

  it('allows ADMIN to GET /users with 200 and omits password field', async () => {
    const res = await request(app.getHttpServer())
      .get('/users')
      .set('x-test-user-id', adminUser.id)
      .expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      id: adminUser.id,
      email: adminUser.email,
      role: UserRoleEnum.ADMIN,
    });
    expect(res.body[0]).not.toHaveProperty('password');
  });
});
