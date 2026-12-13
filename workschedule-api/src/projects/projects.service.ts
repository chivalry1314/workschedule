import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { CloudBaseService } from '../cloudbase/cloudbase.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';

@Injectable()
export class ProjectsService {
  constructor(private cloudbase: CloudBaseService) {}

  private mapProject(row: any) {
    return {
      id: Number(row.id),
      name: row.name,
      code: row.code,
      remark: row.remark,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async create(dto: CreateProjectDto) {
    if (dto.code) {
      const { count, error: countError } = await this.cloudbase
        .from('projects')
        .select('*', { count: 'exact', head: true })
        .eq('code', dto.code);
      if (countError) throw countError;
      if ((count ?? 0) > 0) {
        throw new ConflictException('项目编码已存在');
      }
    }

    const { data, error } = await this.cloudbase
      .from('projects')
      .insert({
        name: dto.name,
        code: dto.code ?? null,
        remark: dto.remark ?? null,
      })
      .select('id,name,code,remark,status,created_at,updated_at');
    if (error) throw error;

    return this.mapProject((data as any[])[0]);
  }

  async findAll(projectId?: bigint) {
    let builder: any = this.cloudbase
      .from('projects')
      .select('id,name,code,remark,status,created_at,updated_at')
      .order('created_at', { ascending: false });

    if (projectId !== undefined && projectId !== null) {
      builder = builder.eq('id', Number(projectId));
    }

    const { data, error } = await builder;
    if (error) throw error;

    return ((data as any[]) ?? []).map((r) => this.mapProject(r));
  }

  async findOne(id: bigint) {
    const { data, error } = await this.cloudbase
      .from('projects')
      .select('id,name,code,remark,status,created_at,updated_at')
      .eq('id', Number(id))
      .limit(1);
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new NotFoundException('项目不存在');
    }
    return this.mapProject((data as any[])[0]);
  }

  async update(id: bigint, dto: UpdateProjectDto) {
    await this.findOne(id);

    const update: any = {};
    if (dto.name !== undefined) update.name = dto.name;
    if (dto.remark !== undefined) update.remark = dto.remark ?? null;
    if (dto.status !== undefined) update.status = dto.status;

    if (Object.keys(update).length === 0) return this.findOne(id);

    update.updated_at = new Date().toISOString();

    const { error } = await this.cloudbase
      .from('projects')
      .update(update)
      .eq('id', Number(id));
    if (error) throw error;

    return this.findOne(id);
  }
}
