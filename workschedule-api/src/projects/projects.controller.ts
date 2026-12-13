import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { AdminGuard } from '../auth/guards/admin.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { ProjectsService } from './projects.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';

@Controller('projects')
@UseGuards(JwtAuthGuard)
export class ProjectsController {
  constructor(private projectsService: ProjectsService) {}

  @Post()
  @UseGuards(AdminGuard)
  create(@Body() dto: CreateProjectDto) {
    return this.projectsService.create(dto);
  }

  @Get()
  list(@CurrentUser('isAdmin') isAdmin: boolean, @CurrentUser('projectId') projectId: bigint | null) {
    // 系统管理员查看全部，项目管理员/普通用户只看自己所在项目
    return this.projectsService.findAll(isAdmin ? undefined : projectId ?? undefined);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser('projectId') projectId: bigint | null) {
    // 非系统管理员只能查看自己项目
    if (projectId !== undefined && projectId !== null && Number(projectId) !== id) {
      return this.projectsService.findAll(projectId);
    }
    return this.projectsService.findOne(BigInt(id));
  }

  @Put(':id')
  @UseGuards(AdminGuard)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProjectDto) {
    return this.projectsService.update(BigInt(id), dto);
  }
}
