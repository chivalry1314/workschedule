import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtStrategy } from './jwt.strategy.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { ProjectAdminGuard } from './guards/project-admin.guard.js';
import { UsersModule } from '../users/users.module.js';
import { CloudBaseModule } from '../cloudbase/cloudbase.module.js';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get('JWT_SECRET'),
        signOptions: {
          expiresIn: config.get('JWT_EXPIRES_IN', '2h'),
        },
      }),
    }),
    forwardRef(() => UsersModule),
    CloudBaseModule,
  ],
  providers: [AuthService, JwtStrategy, JwtAuthGuard, ProjectAdminGuard],
  controllers: [AuthController],
  exports: [AuthService, JwtModule, PassportModule, JwtAuthGuard, ProjectAdminGuard],
})
export class AuthModule {}
