import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { RolesService } from './roles.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ProjectAdminGuard } from '../auth/guards/project-admin.guard.js';
import { CurrentProject } from '../auth/decorators/current-project.decorator.js';
import { CreateRoleDto } from './dto/create-role.dto.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';

@Controller('roles')
@UseGuards(JwtAuthGuard)
export class RolesController {
  constructor(private rolesService: RolesService) {}

  @Get()
  findAll(@CurrentProject() projectId: bigint | undefined) {
    return this.rolesService.findAll(projectId);
  }

  @Post()
  @UseGuards(ProjectAdminGuard)
  create(
    @CurrentProject() projectId: bigint | undefined,
    @Body() dto: CreateRoleDto,
  ) {
    return this.rolesService.create(dto, projectId);
  }

  @Get(':id')
  findOne(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.rolesService.findOne(BigInt(id), projectId);
  }

  @Put(':id')
  @UseGuards(ProjectAdminGuard)
  update(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.rolesService.update(BigInt(id), dto, projectId);
  }

  @Delete(':id')
  @UseGuards(ProjectAdminGuard)
  remove(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.rolesService.remove(BigInt(id), projectId);
  }
}
