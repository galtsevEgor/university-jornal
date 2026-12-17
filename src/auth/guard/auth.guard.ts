import {
  Injectable,
  CanActivate,
  ExecutionContext,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { UserService } from 'src/user/user.service';

@Injectable()
export class AuthGuard implements CanActivate {
  public constructor(private readonly userService: UserService) {}

  public async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    if (!request.session?.userId) {
      throw new UnauthorizedException('User is unauthorized');
    }

    let user;
    try {
      user = await this.userService.findById(request.session.userId);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new UnauthorizedException('User is unauthorized');
      }
      throw error;
    }

    if (!user) {
      throw new UnauthorizedException('User is unauthorized');
    }

    request.user = user;

    return true;
  }
}
