import {
  IsString,
  IsOptional,
  IsBoolean,
  IsInt,
  IsDateString,
} from 'class-validator';

export class UpdateUserDto {
  @IsString()
  @IsOptional()
  realName?: string;

  @IsInt()
  @IsOptional()
  roleId?: number;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsString()
  @IsOptional()
  remark?: string;

  @IsBoolean()
  @IsOptional()
  isAdmin?: boolean;

  @IsBoolean()
  @IsOptional()
  isProjectAdmin?: boolean;

  @IsInt()
  @IsOptional()
  projectId?: number | null;

  @IsInt()
  @IsOptional()
  status?: number;

  @IsDateString()
  @IsOptional()
  inactiveDate?: string;
}
