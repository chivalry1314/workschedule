import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Query,
  Param,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { SchedulesService } from './schedules.service.js';
import { UsersService } from '../users/users.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ProjectAdminGuard } from '../auth/guards/project-admin.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { CurrentProject } from '../auth/decorators/current-project.decorator.js';
import { SaveScheduleDto } from './dto/save-schedule.dto.js';
import { InitializeScheduleDto } from './dto/initialize-schedule.dto.js';
import { ClearAllSchedulesDto } from './dto/clear-all-schedules.dto.js';

@Controller('schedules')
@UseGuards(JwtAuthGuard)
export class SchedulesController {
  constructor(
    private schedulesService: SchedulesService,
    private usersService: UsersService,
  ) {}

  @Get('mine')
  getMySchedules(
    @CurrentUser('sub') userId: bigint,
    @CurrentProject() projectId: bigint | undefined,
    @Query('year') year: string,
    @Query('month') month: string,
  ) {
    return this.schedulesService.getMySchedules(userId, +year, +month, projectId);
  }

  @Post('mine')
  saveMySchedules(
    @CurrentUser('sub') userId: bigint,
    @CurrentProject() projectId: bigint | undefined,
    @Body() dto: SaveScheduleDto,
  ) {
    return this.schedulesService.saveMySchedules(userId, dto, projectId);
  }

  @Post('mine/submit')
  submitMySchedules(
    @CurrentUser('sub') userId: bigint,
    @CurrentProject() projectId: bigint | undefined,
    @Query('year') year: string,
    @Query('month') month: string,
  ) {
    return this.schedulesService.submitMySchedules(userId, +year, +month, projectId);
  }

  @Get('all')
  getAllSchedules(
    @CurrentProject() projectId: bigint | undefined,
    @Query('year') year: string,
    @Query('month') month: string,
    @Query('roleId') roleId?: string,
    @Query('shiftTypeId') shiftTypeId?: string,
  ) {
    return this.schedulesService.getAllSchedules(+year, +month, projectId, {
      roleId: roleId ? BigInt(roleId) : undefined,
      shiftTypeId: shiftTypeId ? BigInt(shiftTypeId) : undefined,
    });
  }

  @Get('users/:userId')
  async getUserSchedules(
    @CurrentUser('sub') currentUserId: bigint,
    @CurrentUser('isAdmin') isAdmin: boolean,
    @CurrentUser('isProjectAdmin') isProjectAdmin: boolean,
    @CurrentProject() projectId: bigint | undefined,
    @Param('userId') userId: string,
    @Query('year') year: string,
    @Query('month') month: string,
  ) {
    // 普通用户只能查看同一项目内其他用户的排班（用于换班）
    if (!isAdmin && !isProjectAdmin) {
      const targetUser = await this.usersService.findById(BigInt(userId));
      if (!targetUser) {
        throw new ForbiddenException('无法查看该用户排班');
      }
      const currentUser = await this.usersService.findById(currentUserId);
      if (!currentUser || targetUser.projectId !== currentUser.projectId) {
        throw new ForbiddenException('只能查看同项目用户的排班');
      }
    }
    return this.schedulesService.getMySchedules(BigInt(userId), +year, +month, projectId);
  }

  @Put('users/:userId')
  @UseGuards(ProjectAdminGuard)
  adminSaveUserSchedules(
    @CurrentProject() projectId: bigint | undefined,
    @Param('userId') userId: string,
    @Body() dto: SaveScheduleDto,
  ) {
    return this.schedulesService.adminSaveUserSchedules(BigInt(userId), dto, projectId);
  }

  @Post('users/:userId/clear')
  @UseGuards(ProjectAdminGuard)
  clearUserSchedules(
    @CurrentProject() projectId: bigint | undefined,
    @Param('userId') userId: string,
    @Query('year') year: string,
    @Query('month') month: string,
  ) {
    return this.schedulesService.clearUserSchedules(BigInt(userId), +year, +month, projectId);
  }

  @Post('initialize')
  @UseGuards(ProjectAdminGuard)
  initializeSchedules(
    @CurrentProject() projectId: bigint | undefined,
    @Body() dto: InitializeScheduleDto,
  ) {
    return this.schedulesService.initializeSchedules(dto, projectId);
  }

  @Post('clear-all')
  @UseGuards(ProjectAdminGuard)
  clearAllSchedules(
    @CurrentProject() projectId: bigint | undefined,
    @Body() dto: ClearAllSchedulesDto,
  ) {
    return this.schedulesService.clearAllSchedules(dto.year, dto.month, projectId);
  }

  @Post(':id/lock')
  @UseGuards(ProjectAdminGuard)
  lockMonth(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
    @Query('year') year: string,
    @Query('month') month: string,
  ) {
    return this.schedulesService.lockMonth(BigInt(id), +year, +month, projectId);
  }

  @Post(':id/unlock')
  @UseGuards(ProjectAdminGuard)
  unlockMonth(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
    @Query('year') year: string,
    @Query('month') month: string,
  ) {
    return this.schedulesService.unlockMonth(BigInt(id), +year, +month, projectId);
  }

  @Post(':id/reject')
  @UseGuards(ProjectAdminGuard)
  rejectMonth(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
    @Query('year') year: string,
    @Query('month') month: string,
  ) {
    return this.schedulesService.rejectMonth(BigInt(id), +year, +month, projectId);
  }
}
