import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Authorization } from 'src/auth/decorators/auth.decorator';
import { ScheduleService } from './schedule.service';

@ApiTags('schedule')
@ApiCookieAuth('session')
@Controller('schedule')
export class ScheduleController {
  constructor(private readonly scheduleService: ScheduleService) {}

  @Get(':id')
  @Authorization()
  async findById(@Param('id') id: string) {
    try {
      return await this.scheduleService.findById(id);
    } catch (error) {
      throw new NotFoundException(error.message);
    }
  }
}
