import {
  ExecutionContext,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from './auth.guard';
import { UserService } from 'src/user/user.service';

describe('AuthGuard', () => {
  const createContext = (request: Record<string, any>): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    }) as unknown as ExecutionContext;

  it('throws UnauthorizedException when session is missing', async () => {
    const userService = { findById: jest.fn() } as unknown as UserService;
    const guard = new AuthGuard(userService);

    await expect(guard.canActivate(createContext({}))).rejects.toThrow(
      UnauthorizedException,
    );
    expect(userService.findById).not.toHaveBeenCalled();
  });

  it('throws UnauthorizedException when session userId is missing', async () => {
    const userService = { findById: jest.fn() } as unknown as UserService;
    const guard = new AuthGuard(userService);

    await expect(
      guard.canActivate(createContext({ session: {} })),
    ).rejects.toThrow(UnauthorizedException);
    expect(userService.findById).not.toHaveBeenCalled();
  });

  it('throws UnauthorizedException when user record is missing', async () => {
    const userService = {
      findById: jest.fn().mockResolvedValue(null),
    } as unknown as UserService;
    const guard = new AuthGuard(userService);

    await expect(
      guard.canActivate(createContext({ session: { userId: 'u-1' } })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('converts NotFoundException from UserService into UnauthorizedException for stale sessions', async () => {
    const userService = {
      findById: jest
        .fn()
        .mockRejectedValue(new NotFoundException('User not found')),
    } as unknown as UserService;
    const guard = new AuthGuard(userService);

    await expect(
      guard.canActivate(createContext({ session: { userId: 'deleted-user' } })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('attaches request.user and returns true for a valid session', async () => {
    const user = { id: 'u-1', role: 'STUDENT', email: 's@example.com' };
    const userService = {
      findById: jest.fn().mockResolvedValue(user),
    } as unknown as UserService;
    const guard = new AuthGuard(userService);
    const request: Record<string, any> = { session: { userId: 'u-1' } };

    const allowed = await guard.canActivate(createContext(request));

    expect(allowed).toBe(true);
    expect(userService.findById).toHaveBeenCalledWith('u-1');
    expect(request.user).toEqual(user);
  });
});
