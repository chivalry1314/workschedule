import { Injectable } from '@nestjs/common';
import { CloudBaseService } from '../cloudbase/cloudbase.service.js';

@Injectable()
export class SettingsService {
  constructor(private cloudbase: CloudBaseService) {}

  private mapSetting(row: any) {
    return {
      id: row.id,
      settingKey: row.setting_key,
      settingValue: row.setting_value,
      remark: row.remark,
    };
  }

  async findAll(projectId?: bigint) {
    let builder: any = this.cloudbase
      .from('settings')
      .select('id,setting_key,setting_value,remark,project_id');
    if (projectId !== undefined) {
      builder = builder.eq('project_id', Number(projectId));
    } else {
      builder = builder.eq('project_id', null);
    }
    const { data, error } = await builder;
    if (error) throw error;

    return (data as any[]).map((r) => this.mapSetting(r));
  }

  async getValue(key: string, defaultValue?: string, projectId?: bigint) {
    let builder: any = this.cloudbase
      .from('settings')
      .select('setting_value')
      .eq('setting_key', key);
    if (projectId !== undefined) {
      builder = builder.eq('project_id', Number(projectId));
    } else {
      builder = builder.eq('project_id', null);
    }
    const { data, error } = await builder.limit(1);
    if (error) throw error;

    const value = (data?.[0] as any)?.setting_value;
    return value ?? defaultValue;
  }

  async upsert(key: string, value: string, remark?: string, projectId?: bigint) {
    let countBuilder: any = this.cloudbase
      .from('settings')
      .select('*', { count: 'exact', head: true })
      .eq('setting_key', key);
    if (projectId !== undefined) {
      countBuilder = countBuilder.eq('project_id', Number(projectId));
    } else {
      countBuilder = countBuilder.eq('project_id', null);
    }
    const { count, error: countError } = await countBuilder;
    if (countError) throw countError;

    const record: any = {
      setting_key: key,
      setting_value: value ?? null,
      remark: remark ?? null,
      project_id: projectId !== undefined ? Number(projectId) : null,
    };

    if ((count ?? 0) > 0) {
      let updateBuilder: any = this.cloudbase
        .from('settings')
        .update({
          setting_value: value ?? null,
          remark: remark ?? null,
        })
        .eq('setting_key', key);
      if (projectId !== undefined) {
        updateBuilder = updateBuilder.eq('project_id', Number(projectId));
      } else {
        updateBuilder = updateBuilder.eq('project_id', null);
      }
      const { error } = await updateBuilder;
      if (error) throw error;
    } else {
      const { error } = await this.cloudbase.from('settings').insert(record);
      if (error) throw error;
    }

    let selectBuilder: any = this.cloudbase
      .from('settings')
      .select('id,setting_key,setting_value,remark,project_id')
      .eq('setting_key', key);
    if (projectId !== undefined) {
      selectBuilder = selectBuilder.eq('project_id', Number(projectId));
    } else {
      selectBuilder = selectBuilder.eq('project_id', null);
    }
    const { data, error } = await selectBuilder.limit(1);
    if (error) throw error;

    return this.mapSetting((data as any[])[0]);
  }

  async updateBatch(
    items: { settingKey: string; settingValue: string; remark?: string }[],
    projectId?: bigint,
  ) {
    const results = [];
    for (const item of items) {
      results.push(await this.upsert(item.settingKey, item.settingValue, item.remark, projectId));
    }
    return results;
  }
}
