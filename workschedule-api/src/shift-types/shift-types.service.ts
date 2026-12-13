import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { CloudBaseService } from '../cloudbase/cloudbase.service.js';
import { CreateShiftTypeDto } from './dto/create-shift-type.dto.js';
import { UpdateShiftTypeDto } from './dto/update-shift-type.dto.js';

@Injectable()
export class ShiftTypesService {
  constructor(private cloudbase: CloudBaseService) {}

  private mapType(row: any) {
    return {
      id: row.id,
      projectId: row.project_id,
      name: row.name,
      code: row.code,
      color: row.color,
      timeRange: row.time_range,
      remark: row.remark,
      status: row.status,
      attendanceType: row.attendance_type,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private applyProjectFilter(builder: any, projectId?: bigint | null) {
    if (projectId !== undefined) {
      return builder.eq('project_id', Number(projectId));
    }
    return builder;
  }

  async create(dto: CreateShiftTypeDto, projectId?: bigint | null) {
    let countBuilder: any = this.cloudbase
      .from('shift_types')
      .select('*', { count: 'exact', head: true })
      .eq('code', dto.code);
    countBuilder = this.applyProjectFilter(countBuilder, projectId);

    const { count, error: countError } = await countBuilder;
    if (countError) throw countError;
    if ((count ?? 0) > 0) {
      throw new ConflictException('类型编码已存在');
    }

    const insert: any = {
      project_id: projectId ?? null,
      name: dto.name,
      code: dto.code,
      color: dto.color ?? '#3B82F6',
      time_range: dto.timeRange ?? null,
      remark: dto.remark ?? null,
      status: dto.status ?? 1,
      attendance_type: dto.attendanceType ?? 1,
    };

    const { data, error } = await this.cloudbase
      .from('shift_types')
      .insert(insert)
      .select(
        'id,project_id,name,code,color,time_range,remark,status,attendance_type,created_at,updated_at',
      );
    if (error) throw error;

    return this.mapType((data as any[])[0]);
  }

  async findAll(projectId?: bigint | null) {
    let builder: any = this.cloudbase
      .from('shift_types')
      .select(
        'id,project_id,name,code,color,time_range,remark,status,attendance_type,created_at,updated_at',
      )
      .order('created_at', { ascending: false });
    builder = this.applyProjectFilter(builder, projectId);

    const { data, error } = await builder;
    if (error) throw error;

    return (data as any[]).map((r) => this.mapType(r));
  }

  async findOne(id: bigint, projectId?: bigint | null) {
    let builder: any = this.cloudbase
      .from('shift_types')
      .select(
        'id,project_id,name,code,color,time_range,remark,status,attendance_type,created_at,updated_at',
      )
      .eq('id', id);
    builder = this.applyProjectFilter(builder, projectId);

    const { data, error } = await builder.limit(1);
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new NotFoundException('值班类型不存在');
    }
    return this.mapType((data as any[])[0]);
  }

  async update(id: bigint, dto: UpdateShiftTypeDto, projectId?: bigint | null) {
    await this.findOne(id, projectId);

    const update: any = {};
    if (dto.name !== undefined) update.name = dto.name;
    if (dto.color !== undefined) update.color = dto.color;
    if (dto.timeRange !== undefined) update.time_range = dto.timeRange ?? null;
    if (dto.remark !== undefined) update.remark = dto.remark ?? null;
    if (dto.attendanceType !== undefined) update.attendance_type = dto.attendanceType;

    if (Object.keys(update).length === 0) return this.findOne(id, projectId);

    update.updated_at = new Date().toISOString();

    const { error } = await this.cloudbase
      .from('shift_types')
      .update(update)
      .eq('id', id);
    if (error) throw error;

    return this.findOne(id, projectId);
  }

  async remove(id: bigint, projectId?: bigint | null) {
    await this.findOne(id, projectId);

    const { count, error: countError } = await this.cloudbase
      .from('schedules')
      .select('*', { count: 'exact', head: true })
      .eq('shift_type_id', id);
    if (countError) throw countError;
    if ((count ?? 0) > 0) {
      throw new BadRequestException('该类型已被使用，无法删除，建议禁用');
    }

    const { error } = await this.cloudbase
      .from('shift_types')
      .delete()
      .eq('id', id);
    if (error) throw error;

    return { message: '删除成功' };
  }

  async toggleStatus(id: bigint, projectId?: bigint | null) {
    const type = await this.findOne(id, projectId);
    const newStatus = type.status === 1 ? 0 : 1;

    const { error } = await this.cloudbase
      .from('shift_types')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw error;

    return this.findOne(id, projectId);
  }
}
