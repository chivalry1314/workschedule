import { Controller, Get, Put, Body, Query, UseGuards } from '@nestjs/common';
import { ScheduleRulesService } from './schedule-rules.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ProjectAdminGuard } from '../auth/guards/project-admin.guard.js';
import { CurrentProject } from '../auth/decorators/current-project.decorator.js';

@Controller('schedule-rules')
@UseGuards(JwtAuthGuard)
export class ScheduleRulesController {
  constructor(private scheduleRulesService: ScheduleRulesService) {}

  @Get()
  findAll(
    @CurrentProject() projectId: bigint | undefined,
    @Query('monthKey') monthKey?: string,
  ) {
    return this.scheduleRulesService.findAll(monthKey, projectId);
  }

  @Put()
  @UseGuards(ProjectAdminGuard)
  replaceAll(
    @CurrentProject() projectId: bigint | undefined,
    @Body() body: { monthKey: string; rules: { ruleType: number; shiftTypeId?: number; attendanceType?: number; maxCount: number }[] },
  ) {
    return this.scheduleRulesService.replaceAll(
      body?.monthKey,
      body?.rules ?? [],
      projectId,
    );
  }
}
