import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ShiftTypesService } from './shift-types.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ProjectAdminGuard } from '../auth/guards/project-admin.guard.js';
import { CurrentProject } from '../auth/decorators/current-project.decorator.js';
import { CreateShiftTypeDto } from './dto/create-shift-type.dto.js';
import { UpdateShiftTypeDto } from './dto/update-shift-type.dto.js';

@Controller('shift-types')
@UseGuards(JwtAuthGuard)
export class ShiftTypesController {
  constructor(private shiftTypesService: ShiftTypesService) {}

  @Get()
  findAll(@CurrentProject() projectId: bigint | undefined) {
    return this.shiftTypesService.findAll(projectId);
  }

  @Post()
  @UseGuards(ProjectAdminGuard)
  create(
    @CurrentProject() projectId: bigint | undefined,
    @Body() dto: CreateShiftTypeDto,
  ) {
    return this.shiftTypesService.create(dto, projectId);
  }

  @Get(':id')
  findOne(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.shiftTypesService.findOne(BigInt(id), projectId);
  }

  @Put(':id')
  @UseGuards(ProjectAdminGuard)
  update(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
    @Body() dto: UpdateShiftTypeDto,
  ) {
    return this.shiftTypesService.update(BigInt(id), dto, projectId);
  }

  @Delete(':id')
  @UseGuards(ProjectAdminGuard)
  remove(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.shiftTypesService.remove(BigInt(id), projectId);
  }

  @Patch(':id/status')
  @UseGuards(ProjectAdminGuard)
  toggleStatus(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.shiftTypesService.toggleStatus(BigInt(id), projectId);
  }
}
