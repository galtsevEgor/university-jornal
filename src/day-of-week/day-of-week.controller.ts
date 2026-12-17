import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Authorization } from 'src/auth/decorators/auth.decorator';
import { DayOfWeekService } from './day-of-week.service';

@ApiTags('day-of-week')
@ApiCookieAuth('session')
@Controller('day-of-week')
export class DayOfWeekController {
  constructor(private readonly dayOfWeekService: DayOfWeekService) {}

  @Get('day/:id')
  @Authorization()
  async findById(@Param('id') id: string) {
    try {
      return await this.dayOfWeekService.findById(id);
    } catch (error) {
      throw new NotFoundException(error.message);
    }
  }

  @Get(':scheduleId')
  @Authorization()
  async findAll(@Param('scheduleId') scheduleId: string) {
    try {
      return await this.dayOfWeekService.findAllForSchedule(scheduleId);
    } catch (error) {
      throw new NotFoundException(error.message);
    }
  }
}
