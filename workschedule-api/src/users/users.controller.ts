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
import { UsersService } from './users.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ProjectAdminGuard } from '../auth/guards/project-admin.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { CurrentProject } from '../auth/decorators/current-project.decorator.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get()
  @UseGuards(ProjectAdminGuard)
  findAll(
    @CurrentProject() projectId: bigint | undefined,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('keyword') keyword?: string,
    @Query('roleId') roleId?: string,
  ) {
    return this.usersService.findAll({
      page: page ? +page : 1,
      pageSize: pageSize ? +pageSize : 20,
      keyword,
      roleId: roleId ? BigInt(roleId) : undefined,
      projectId,
    });
  }

  @Post()
  @UseGuards(ProjectAdminGuard)
  create(
    @CurrentUser('isAdmin') isAdmin: boolean,
    @CurrentUser('projectId') userProjectId: bigint | null,
    @Body() dto: CreateUserDto,
  ) {
    // 项目管理员创建的人员自动归属当前项目，且不能创建系统管理员
    if (!isAdmin) {
      dto.projectId = userProjectId ? Number(userProjectId) : null;
      dto.isAdmin = false;
      if (dto.isProjectAdmin) {
        dto.isProjectAdmin = false;
      }
    }
    return this.usersService.create(dto);
  }

  @Get(':id')
  @UseGuards(ProjectAdminGuard)
  findOne(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.usersService.findOne(BigInt(id), projectId);
  }

  @Put(':id')
  @UseGuards(ProjectAdminGuard)
  async update(
    @CurrentUser('isAdmin') isAdmin: boolean,
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    // 项目管理员不能将人员调到其他项目，也不能授予系统管理员权限
    if (!isAdmin) {
      dto.projectId = undefined;
      dto.isAdmin = undefined;
    }
    await this.usersService.update(BigInt(id), dto);
    return this.usersService.findOne(BigInt(id), projectId);
  }

  @Delete(':id')
  @UseGuards(ProjectAdminGuard)
  remove(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.usersService.remove(BigInt(id), projectId);
  }

  @Post(':id/reset-password')
  @UseGuards(ProjectAdminGuard)
  resetPassword(
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
    @Body('password') password: string,
  ) {
    return this.usersService.resetPassword(BigInt(id), password, projectId);
  }
}
