import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { UserRoleEnum } from 'prisma/__generated__';
import { Authorization } from 'src/auth/decorators/auth.decorator';
import { UserService } from './user.service';

@ApiTags('users')
@ApiCookieAuth('session')
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @Authorization(UserRoleEnum.ADMIN, UserRoleEnum.MODERATOR)
  @HttpCode(HttpStatus.OK)
  public async findMany() {
    return this.userService.findMany();
  }
}
