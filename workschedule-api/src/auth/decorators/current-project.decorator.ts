import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { JwtUserPayload } from '../jwt.strategy.js';

/**
 * 获取当前项目 ID。
 * - 项目管理员：强制使用 JWT 中的 projectId，忽略 header，防止越权。
 * - 系统管理员：优先读取 X-Project-Id header，未传则使用 JWT 中的 projectId。
 */
export const CurrentProject = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as JwtUserPayload | undefined;
    if (!user) return undefined;

    // 非系统管理员固定只能看自己的项目
    if (!user.isAdmin) {
      return user.projectId ?? undefined;
    }

    // 系统管理员允许通过 header 切换项目
    // 未传 header 时返回 undefined，表示查看所有项目
    const headerProjectId = request.headers['x-project-id'];
    if (headerProjectId === undefined || headerProjectId === '') {
      return undefined;
    }

    return BigInt(headerProjectId);
  },
);
