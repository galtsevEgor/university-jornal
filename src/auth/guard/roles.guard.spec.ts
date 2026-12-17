import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRoleEnum } from 'prisma/__generated__';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  const createContext = (request: Record<string, any>): ExecutionContext =>
    ({
      getHandler: () => 'handler',
      getClass: () => 'class',
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    }) as unknown as ExecutionContext;

  it('allows access when no roles metadata is set', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    await expect(guard.canActivate(createContext({}))).resolves.toBe(true);
  });

  it('throws ForbiddenException when request.user is missing or role is insufficient', async () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValue([UserRoleEnum.ADMIN, UserRoleEnum.MODERATOR]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    await expect(guard.canActivate(createContext({}))).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      guard.canActivate(
        createContext({ user: { id: 'u-1', role: UserRoleEnum.STUDENT } }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('returns true when user role is authorized', async () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValue([UserRoleEnum.ADMIN, UserRoleEnum.MODERATOR]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    await expect(
      guard.canActivate(
        createContext({ user: { id: 'u-2', role: UserRoleEnum.ADMIN } }),
      ),
    ).resolves.toBe(true);
  });
});
