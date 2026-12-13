import { Controller, Get, Put, Body, UseGuards } from '@nestjs/common';
import { SettingsService } from './settings.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ProjectAdminGuard } from '../auth/guards/project-admin.guard.js';
import { CurrentProject } from '../auth/decorators/current-project.decorator.js';

@Controller('settings')
@UseGuards(JwtAuthGuard)
export class SettingsController {
  constructor(private settingsService: SettingsService) {}

  @Get()
  findAll(@CurrentProject() projectId: bigint | undefined) {
    return this.settingsService.findAll(projectId);
  }

  @Put()
  @UseGuards(ProjectAdminGuard)
  updateBatch(
    @CurrentProject() projectId: bigint | undefined,
    @Body() items: { settingKey: string; settingValue: string; remark?: string }[],
  ) {
    return this.settingsService.updateBatch(items, projectId);
  }
}
