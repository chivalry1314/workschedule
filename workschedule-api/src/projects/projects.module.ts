import { Module } from '@nestjs/common';
import { ProjectsController } from './projects.controller.js';
import { ProjectsService } from './projects.service.js';
import { CloudBaseModule } from '../cloudbase/cloudbase.module.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [CloudBaseModule, AuthModule],
  controllers: [ProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
