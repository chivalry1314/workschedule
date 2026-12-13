import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ScheduleTemplatesService } from './schedule-templates.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ProjectAdminGuard } from '../auth/guards/project-admin.guard.js';
import { CurrentProject } from '../auth/decorators/current-project.decorator.js';
import { CreateScheduleTemplateDto } from './dto/create-schedule-template.dto.js';
import { UpdateScheduleTemplateDto } from './dto/update-schedule-template.dto.js';

@Controller('schedule-templates')
@UseGuards(JwtAuthGuard)
export class ScheduleTemplatesController {
  constructor(private scheduleTemplatesService: ScheduleTemplatesService) {}

  @Get()
  @UseGuards(ProjectAdminGuard)
  findAll(
    @CurrentProject() projectId: bigint | undefined,
    @Query('keyword') keyword?: string,
    @Query('status') status?: string,
  ) {
    return this.scheduleTemplatesService.findAll(
      {
        keyword,
        status: status !== undefined ? Number(status) : undefined,
      },
      projectId,
    );
  }

  @Get('active')
  @UseGuards(ProjectAdminGuard)
  findActive(@CurrentProject() projectId: bigint | undefined) {
    return this.scheduleTemplatesService.findActiveTemplates(projectId);
  }

  @Post()
  @UseGuards(ProjectAdminGuard)
  create(
    @CurrentProject() projectId: bigint | undefined,
    @Body() dto: CreateScheduleTemplateDto,
  ) {
    return this.scheduleTemplatesService.create(dto, projectId);
  }

  @Get(':id')
  @UseGuards(ProjectAdminGuard)
  findOne(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.scheduleTemplatesService.findOne(BigInt(id), projectId);
  }

  @Put(':id')
  @UseGuards(ProjectAdminGuard)
  update(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
    @Body() dto: UpdateScheduleTemplateDto,
  ) {
    return this.scheduleTemplatesService.update(BigInt(id), dto, projectId);
  }

  @Delete(':id')
  @UseGuards(ProjectAdminGuard)
  remove(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.scheduleTemplatesService.remove(BigInt(id), projectId);
  }
}
