import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import type { JwtUserPayload } from '../jwt.strategy.js';

@Injectable()
export class ProjectAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user as JwtUserPayload | undefined;
    if (!user || (!user.isAdmin && !user.isProjectAdmin)) {
      throw new ForbiddenException('需要管理员或项目管理员权限');
    }
    return true;
  }
}
