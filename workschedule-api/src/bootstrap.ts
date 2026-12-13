import type { Express } from 'express';
import express, { json } from 'express';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ExpressAdapter } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { UsersService } from './users/users.service.js';
import { TransformInterceptor } from './common/interceptors/transform.interceptor.js';

export async function createNestApp(existingApp?: Express, prefix = 'api/v1') {
  const t0 = Date.now();
  const app = existingApp
    ? await NestFactory.create(AppModule, new ExpressAdapter(existingApp))
    : await NestFactory.create(AppModule);

  app.enableCors({
    origin: true,
    credentials: true,
  });

  app.setGlobalPrefix(prefix);

  // 显式使用 body-parser 并强制 UTF-8，避免部分客户端/Windows 环境下编码识别错误
  app.use(json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.useGlobalInterceptors(new TransformInterceptor());

  // 等待 CloudBase SDK 初始化完成
  await app.init();

  // 插入默认管理员改为后台执行，不阻塞请求响应（首次冷启动时尤其重要）
  try {
    const usersService = app.get(UsersService);
    usersService.seedAdmin().catch((err: any) => {
      console.error(
        '[Bootstrap] 初始化默认管理员失败，请确认已在 CloudBase 控制台执行 scripts/schema.sql：',
        err?.message || err,
      );
    });
  } catch (err: any) {
    console.error('[Bootstrap] 获取 UsersService 失败：', err?.message || err);
  }

  console.log(`[Bootstrap] NestJS 应用初始化完成，prefix=${prefix}，耗时 ${Date.now() - t0}ms`);
  return app;
}
