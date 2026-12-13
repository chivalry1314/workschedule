import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ScheduleStatisticsService } from './schedule-statistics.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ProjectAdminGuard } from '../auth/guards/project-admin.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { CurrentProject } from '../auth/decorators/current-project.decorator.js';

@Controller('schedule-statistics')
@UseGuards(JwtAuthGuard)
export class ScheduleStatisticsController {
  constructor(private scheduleStatisticsService: ScheduleStatisticsService) {}

  @Get()
  getStatistics(
    @CurrentProject() projectId: bigint | undefined,
    @Query('startMonth') startMonth?: string,
    @Query('endMonth') endMonth?: string,
  ) {
    return this.scheduleStatisticsService.getStatistics(
      projectId,
      { startMonth, endMonth },
    );
  }

  @Get('start-month')
  @UseGuards(ProjectAdminGuard)
  getStartMonth(@CurrentProject() projectId: bigint | undefined) {
    return this.scheduleStatisticsService.getStartMonth(projectId);
  }

  @Post('start-month')
  @UseGuards(ProjectAdminGuard)
  setStartMonth(
    @CurrentProject() projectId: bigint | undefined,
    @Body('startMonth') startMonth: string,
  ) {
    return this.scheduleStatisticsService.setStartMonth(startMonth, projectId);
  }

  @Get('end-month')
  @UseGuards(ProjectAdminGuard)
  getEndMonth(@CurrentProject() projectId: bigint | undefined) {
    return this.scheduleStatisticsService.getEndMonth(projectId);
  }

  @Post('end-month')
  @UseGuards(ProjectAdminGuard)
  setEndMonth(
    @CurrentProject() projectId: bigint | undefined,
    @Body('endMonth') endMonth: string,
  ) {
    return this.scheduleStatisticsService.setEndMonth(endMonth, projectId);
  }
}
