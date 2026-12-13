import { Controller, Get, Put, Body, Query, UseGuards } from '@nestjs/common';
import { ScheduleWindowsService } from './schedule-windows.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ProjectAdminGuard } from '../auth/guards/project-admin.guard.js';
import { CurrentProject } from '../auth/decorators/current-project.decorator.js';

@Controller('schedule-windows')
@UseGuards(JwtAuthGuard)
export class ScheduleWindowsController {
  constructor(private scheduleWindowsService: ScheduleWindowsService) {}

  @Get()
  findByMonth(
    @CurrentProject() projectId: bigint | undefined,
    @Query('monthKey') monthKey: string,
  ) {
    return this.scheduleWindowsService.findByMonth(monthKey, projectId);
  }

  @Put()
  @UseGuards(ProjectAdminGuard)
  upsert(
    @CurrentProject() projectId: bigint | undefined,
    @Body() body: { monthKey: string; startAt?: string; endAt?: string },
  ) {
    return this.scheduleWindowsService.upsert(body, projectId);
  }
}
