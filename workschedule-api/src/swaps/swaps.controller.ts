import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { SwapsService } from './swaps.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ProjectAdminGuard } from '../auth/guards/project-admin.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { CurrentProject } from '../auth/decorators/current-project.decorator.js';
import { CreateSwapDto } from './dto/create-swap.dto.js';

@Controller('swaps')
@UseGuards(JwtAuthGuard)
export class SwapsController {
  constructor(private swapsService: SwapsService) {}

  @Get()
  findByUser(
    @CurrentUser('sub') userId: bigint,
    @CurrentProject() projectId: bigint | undefined,
  ) {
    return this.swapsService.findByUser(userId, projectId);
  }

  @Post()
  create(
    @CurrentUser('sub') userId: bigint,
    @CurrentProject() projectId: bigint | undefined,
    @Body() dto: CreateSwapDto,
  ) {
    return this.swapsService.create(userId, dto, projectId);
  }

  @Post(':id/approve')
  approve(
    @CurrentUser('sub') userId: bigint,
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.swapsService.approve(BigInt(id), userId, projectId);
  }

  @Post(':id/reject')
  reject(
    @CurrentUser('sub') userId: bigint,
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.swapsService.reject(BigInt(id), userId, projectId);
  }

  @Post(':id/withdraw')
  withdraw(
    @CurrentUser('sub') userId: bigint,
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.swapsService.withdraw(BigInt(id), userId, projectId);
  }

  @Post(':id/admin-approve')
  @UseGuards(ProjectAdminGuard)
  adminApprove(
    @CurrentUser('isAdmin') isAdmin: boolean,
    @CurrentUser('sub') adminId: bigint,
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.swapsService.adminApprove(
      BigInt(id),
      adminId,
      true,
      isAdmin ? undefined : projectId,
    );
  }

  @Post(':id/admin-reject')
  @UseGuards(ProjectAdminGuard)
  adminReject(
    @CurrentUser('isAdmin') isAdmin: boolean,
    @CurrentUser('sub') adminId: bigint,
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.swapsService.adminApprove(
      BigInt(id),
      adminId,
      false,
      isAdmin ? undefined : projectId,
    );
  }

  @Get('all')
  @UseGuards(ProjectAdminGuard)
  findAllNonAdmin(
    @CurrentUser('isAdmin') isAdmin: boolean,
    @CurrentProject() projectId: bigint | undefined,
  ) {
    return this.swapsService.findAllNonAdmin(isAdmin ? undefined : projectId);
  }

  @Delete(':id')
  @UseGuards(ProjectAdminGuard)
  remove(
    @CurrentUser('isAdmin') isAdmin: boolean,
    @CurrentProject() projectId: bigint | undefined,
    @Param('id') id: string,
  ) {
    return this.swapsService.remove(BigInt(id), isAdmin ? undefined : projectId);
  }
}
