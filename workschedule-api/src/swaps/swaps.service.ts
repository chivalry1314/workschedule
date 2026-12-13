import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { CloudBaseService } from '../cloudbase/cloudbase.service.js';
import { ScheduleWindowsService } from '../schedule-windows/schedule-windows.service.js';
import { CreateSwapDto } from './dto/create-swap.dto.js';

@Injectable()
export class SwapsService {
  constructor(
    private cloudbase: CloudBaseService,
    private scheduleWindows: ScheduleWindowsService,
  ) {}

  private applyProjectFilter(builder: any, projectId?: bigint | null) {
    if (projectId !== undefined) {
      return builder.eq('project_id', Number(projectId));
    }
    return builder;
  }

  private async assertWindowEditable(monthKey: string, projectId?: bigint | null) {
    const window = await this.scheduleWindows.findByMonth(monthKey, projectId);
    // 未配置时间窗的月份默认不可换班
    if (!window) throw new ForbiddenException('该月份未开放排班，不能换班');
    const now = new Date();
    if (window.startAt && now < new Date(window.startAt)) {
      throw new ForbiddenException('排班尚未开始，不能换班');
    }
    if (window.endAt && now > new Date(window.endAt)) {
      throw new ForbiddenException('排班已结束，不能换班');
    }
  }

  private mapRawSwap(sw: any) {
    return {
      id: Number(sw.id),
      projectId: sw.project_id,
      applicantId: Number(sw.applicant_id),
      applicantScheduleId: Number(sw.applicant_schedule_id),
      applicantShiftTypeId: sw.applicant_shift_type_id
        ? Number(sw.applicant_shift_type_id)
        : null,
      targetUserId: sw.target_user_id ? Number(sw.target_user_id) : null,
      targetScheduleId: sw.target_schedule_id ? Number(sw.target_schedule_id) : null,
      targetShiftTypeId: sw.target_shift_type_id ? Number(sw.target_shift_type_id) : null,
      swapType: Number(sw.swap_type),
      reason: sw.reason,
      status: Number(sw.status),
      adminApproved: sw.admin_approved,
      createdAt: sw.created_at,
      updatedAt: sw.updated_at,
      resolvedAt: sw.resolved_at,
    };
  }

  private async enrichSwaps(swaps: any[], projectId?: bigint | null) {
    if (swaps.length === 0) return [];

    const applicantIds = [
      ...new Set(swaps.map((s) => Number(s.applicant_id)).filter(Boolean)),
    ];
    const targetUserIds = [
      ...new Set(swaps.map((s) => Number(s.target_user_id)).filter(Boolean)),
    ];
    const applicantScheduleIds = [
      ...new Set(swaps.map((s) => Number(s.applicant_schedule_id)).filter(Boolean)),
    ];
    const targetScheduleIds = [
      ...new Set(swaps.map((s) => Number(s.target_schedule_id)).filter(Boolean)),
    ];
    const scheduleIds = [
      ...new Set([...applicantScheduleIds, ...targetScheduleIds]),
    ];

    const userIds = [...new Set([...applicantIds, ...targetUserIds])];
    let userBuilder: any = this.cloudbase
      .from('users')
      .select('id,real_name')
      .in('id', userIds);
    userBuilder = this.applyProjectFilter(userBuilder, projectId);
    const { data: userRows, error: userError } = await userBuilder;
    if (userError) throw userError;
    const userMap = new Map((userRows as any[]).map((u) => [Number(u.id), u]));

    let scheduleBuilder: any = this.cloudbase
      .from('schedules')
      .select('id,work_date,shift_type_id')
      .in('id', scheduleIds);
    scheduleBuilder = this.applyProjectFilter(scheduleBuilder, projectId);
    const { data: scheduleRows, error: scheduleError } = await scheduleBuilder;
    if (scheduleError) throw scheduleError;

    // 换班成功后 schedules.shift_type_id 会被交换，
    // 因此展示时要优先使用 shift_swaps 中记录的申请时班次。
    const originalShiftTypeIds = swaps
      .flatMap((s) => [
        s.applicant_shift_type_id,
        s.target_shift_type_id,
      ])
      .filter(Boolean)
      .map((id) => Number(id));
    const currentShiftTypeIds = (scheduleRows as any[])
      .map((s) => Number(s.shift_type_id))
      .filter(Boolean);
    const shiftTypeIds = [
      ...new Set([...originalShiftTypeIds, ...currentShiftTypeIds]),
    ];
    const shiftTypeMap = await this.loadShiftTypes(shiftTypeIds, projectId);

    const scheduleMap = new Map(
      (scheduleRows as any[]).map((s) => [
        Number(s.id),
        {
          id: Number(s.id),
          workDate: s.work_date,
          shiftType: s.shift_type_id
            ? shiftTypeMap.get(Number(s.shift_type_id)) ?? null
            : null,
        },
      ]),
    );

    const scheduleWithOriginalShiftType = (
      scheduleId: number,
      originalShiftTypeId: number | null,
    ) => {
      const schedule = scheduleMap.get(scheduleId);
      if (!schedule) return null;
      const shiftType = originalShiftTypeId
        ? shiftTypeMap.get(originalShiftTypeId) ?? null
        : schedule.shiftType;
      return { ...schedule, shiftType };
    };

    return swaps.map((sw) => {
      const base = this.mapRawSwap(sw);
      return {
        ...base,
        applicant: (() => {
          const uid = Number(sw.applicant_id);
          const u = userMap.get(uid);
          return { id: uid, realName: u?.real_name };
        })(),
        targetUser: sw.target_user_id
          ? (() => {
              const uid = Number(sw.target_user_id);
              const u = userMap.get(uid);
              return { id: uid, realName: u?.real_name };
            })()
          : null,
        applicantSchedule: scheduleWithOriginalShiftType(
          Number(sw.applicant_schedule_id),
          base.applicantShiftTypeId,
        ),
        targetSchedule: sw.target_schedule_id
          ? scheduleWithOriginalShiftType(
              Number(sw.target_schedule_id),
              base.targetShiftTypeId,
            )
          : null,
      };
    });
  }

  private async loadShiftTypes(ids: any[], projectId?: bigint | null) {
    const uniqueIds = [...new Set(ids.filter(Boolean).map((id) => Number(id)))];
    if (uniqueIds.length === 0) return new Map();

    let builder: any = this.cloudbase
      .from('shift_types')
      .select('id,name,color,attendance_type')
      .in('id', uniqueIds);
    builder = this.applyProjectFilter(builder, projectId);

    const { data, error } = await builder;
    if (error) throw error;

    return new Map((data as any[]).map((st) => [Number(st.id), st]));
  }

  private async fetchSwapById(id: bigint, projectId?: bigint | null) {
    let builder: any = this.cloudbase
      .from('shift_swaps')
      .select('*')
      .eq('id', Number(id));
    builder = this.applyProjectFilter(builder, projectId);

    const { data, error } = await builder.limit(1);
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new NotFoundException('换班申请不存在');
    }
    const enriched = await this.enrichSwaps([data[0]], projectId);
    return enriched[0];
  }

  async create(applicantId: bigint, dto: CreateSwapDto, projectId?: bigint | null) {
    let applicantBuilder: any = this.cloudbase
      .from('schedules')
      .select('id,user_id,shift_type_id,status,month_key')
      .eq('id', Number(dto.applicantScheduleId));
    applicantBuilder = this.applyProjectFilter(applicantBuilder, projectId);

    const { data: applicantRows, error: aError } = await applicantBuilder.limit(1);
    if (aError) throw aError;
    if (
      !applicantRows ||
      applicantRows.length === 0 ||
      Number((applicantRows[0] as any).user_id) !== Number(applicantId)
    ) {
      throw new ForbiddenException('只能发起自己的排班换班');
    }
    const applicantSchedule = applicantRows[0] as any;
    if (!applicantSchedule.shift_type_id) {
      throw new BadRequestException('休息日期不能发起换班');
    }
    await this.assertWindowEditable(applicantSchedule.month_key, projectId);

    let targetSchedule: any = null;
    if (dto.targetScheduleId && dto.targetUserId) {
      let targetBuilder: any = this.cloudbase
        .from('schedules')
        .select('id,user_id,shift_type_id,status,month_key')
        .eq('id', Number(dto.targetScheduleId));
      targetBuilder = this.applyProjectFilter(targetBuilder, projectId);

      const { data: targetRows, error: tError } = await targetBuilder.limit(1);
      if (tError) throw tError;
      if (
        !targetRows ||
        targetRows.length === 0 ||
        Number((targetRows[0] as any).user_id) !== Number(dto.targetUserId)
      ) {
        throw new BadRequestException('目标排班信息不正确');
      }
      targetSchedule = targetRows[0] as any;
      if (!targetSchedule.shift_type_id) {
        throw new BadRequestException('对方休息日期不能换班');
      }
      await this.assertWindowEditable(targetSchedule.month_key, projectId);
    }

    const orFilter = dto.targetScheduleId
      ? `applicant_schedule_id.eq.${Number(dto.applicantScheduleId)},target_schedule_id.eq.${Number(dto.targetScheduleId)}`
      : `applicant_schedule_id.eq.${Number(dto.applicantScheduleId)}`;
    let pendingBuilder: any = this.cloudbase
      .from('shift_swaps')
      .select('id,status')
      .or(orFilter);
    pendingBuilder = this.applyProjectFilter(pendingBuilder, projectId);

    const { data: pendingRows, error: pendingError } = await pendingBuilder;
    if (pendingError) throw pendingError;
    const inProgressStatuses = new Set([0, 1, 4]);
    const hasInProgress = ((pendingRows as any[]) ?? []).some((r) =>
      inProgressStatuses.has(Number(r.status)),
    );
    if (hasInProgress) {
      throw new BadRequestException('当前日期存在进行中的换班申请');
    }

    const applicantMonthLocked = applicantSchedule.status === 2;
    const targetMonthLocked = targetSchedule?.status === 2;

    const { error } = await this.cloudbase.from('shift_swaps').insert({
      project_id: projectId ?? null,
      applicant_id: Number(applicantId),
      applicant_schedule_id: Number(dto.applicantScheduleId),
      applicant_shift_type_id: applicantSchedule.shift_type_id
        ? Number(applicantSchedule.shift_type_id)
        : null,
      target_user_id: dto.targetUserId ? Number(dto.targetUserId) : null,
      target_schedule_id: dto.targetScheduleId ? Number(dto.targetScheduleId) : null,
      target_shift_type_id: targetSchedule?.shift_type_id
        ? Number(targetSchedule.shift_type_id)
        : null,
      swap_type: Number(dto.swapType),
      reason: dto.reason && dto.reason.trim().length > 0 ? dto.reason.trim() : null,
      status: applicantMonthLocked || targetMonthLocked ? 4 : 0,
    });
    if (error) throw error;

    return { message: '换班申请已发起' };
  }

  async findByUser(userId: bigint, projectId?: bigint | null) {
    const [appliedQuery, receivedQuery] = await Promise.all([
      (async () => {
        let builder: any = this.cloudbase
          .from('shift_swaps')
          .select('*')
          .eq('applicant_id', Number(userId))
          .order('created_at', { ascending: false });
        return this.applyProjectFilter(builder, projectId);
      })(),
      (async () => {
        let builder: any = this.cloudbase
          .from('shift_swaps')
          .select('*')
          .eq('target_user_id', Number(userId))
          .order('created_at', { ascending: false });
        return this.applyProjectFilter(builder, projectId);
      })(),
    ]);

    const [{ data: appliedRows, error: aErr }, { data: receivedRows, error: rErr }] =
      await Promise.all([appliedQuery, receivedQuery]);

    if (aErr) throw aErr;
    if (rErr) throw rErr;

    const applied = await this.enrichSwaps((appliedRows as any[]) ?? [], projectId);
    const received = await this.enrichSwaps((receivedRows as any[]) ?? [], projectId);

    return { applied, received };
  }

  async findAllNonAdmin(projectId?: bigint | null) {
    let userBuilder: any = this.cloudbase
      .from('users')
      .select('id')
      .eq('is_admin', false);
    userBuilder = this.applyProjectFilter(userBuilder, projectId);

    const { data: userRows, error: userError } = await userBuilder;
    if (userError) throw userError;

    const userIds = ((userRows as any[]) ?? [])
      .map((u) => Number(u.id))
      .filter(Boolean);
    if (userIds.length === 0) return { all: [] };

    const ids = userIds.join(',');
    let swapBuilder: any = this.cloudbase
      .from('shift_swaps')
      .select('*')
      .or(`applicant_id.in.(${ids}),target_user_id.in.(${ids})`)
      .order('created_at', { ascending: false });
    swapBuilder = this.applyProjectFilter(swapBuilder, projectId);

    const { data: swapRows, error } = await swapBuilder;
    if (error) throw error;

    const all = await this.enrichSwaps((swapRows as any[]) ?? [], projectId);
    return { all };
  }

  async remove(id: bigint, projectId?: bigint | null) {
    let builder: any = this.cloudbase
      .from('shift_swaps')
      .select('id')
      .eq('id', Number(id));
    builder = this.applyProjectFilter(builder, projectId);

    const { data, error } = await builder.limit(1);
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new NotFoundException('换班申请不存在');
    }

    let deleteBuilder: any = this.cloudbase
      .from('shift_swaps')
      .delete()
      .eq('id', Number(id));
    deleteBuilder = this.applyProjectFilter(deleteBuilder, projectId);

    const { error: deleteError } = await deleteBuilder;
    if (deleteError) throw deleteError;

    return { message: '删除成功' };
  }

  async approve(id: bigint, currentUserId: bigint, projectId?: bigint | null) {
    const swap = await this.fetchSwapById(id, projectId);
    if (swap.targetUserId !== Number(currentUserId)) {
      throw new ForbiddenException('只有被申请人可以同意');
    }
    if (swap.status !== 0 && swap.status !== 4) {
      throw new BadRequestException('该申请状态不可操作');
    }

    if (swap.status === 4) {
      const { error } = await this.cloudbase
        .from('shift_swaps')
        .update({ status: 1 })
        .eq('id', Number(id));
      if (error) throw error;
      return { message: '已同意，等待管理员审批' };
    }

    return this.executeSwap(swap, projectId);
  }

  async adminApprove(id: bigint, adminId: bigint, approved: boolean, projectId?: bigint | null) {
    const swap = await this.fetchSwapById(id, projectId);
    if (swap.status !== 4) {
      throw new BadRequestException('申请状态不正确');
    }

    if (approved) {
      return this.executeSwap(swap, projectId, true);
    }

    const { error } = await this.cloudbase
      .from('shift_swaps')
      .update({
        status: 2,
        admin_approved: false,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', Number(id));
    if (error) throw error;
    return { message: '已驳回' };
  }

  async reject(id: bigint, currentUserId: bigint, projectId?: bigint | null) {
    let builder: any = this.cloudbase
      .from('shift_swaps')
      .select('target_user_id,status')
      .eq('id', Number(id));
    builder = this.applyProjectFilter(builder, projectId);

    const { data, error } = await builder.limit(1);
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new NotFoundException('换班申请不存在');
    }
    const row = data[0] as any;
    if (Number(row.target_user_id) !== Number(currentUserId)) {
      throw new ForbiddenException('无权限操作');
    }
    if (row.status !== 0 && row.status !== 4) {
      throw new BadRequestException('该申请状态不可操作');
    }

    const { error: updateError } = await this.cloudbase
      .from('shift_swaps')
      .update({ status: 2, resolved_at: new Date().toISOString() })
      .eq('id', Number(id));
    if (updateError) throw updateError;
    return { message: '已拒绝' };
  }

  async withdraw(id: bigint, currentUserId: bigint, projectId?: bigint | null) {
    let builder: any = this.cloudbase
      .from('shift_swaps')
      .select('applicant_id,status')
      .eq('id', Number(id));
    builder = this.applyProjectFilter(builder, projectId);

    const { data, error } = await builder.limit(1);
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new NotFoundException('换班申请不存在');
    }
    const row = data[0] as any;
    if (Number(row.applicant_id) !== Number(currentUserId)) {
      throw new ForbiddenException('只能撤回自己发起的申请');
    }
    if (row.status !== 0 && row.status !== 4) {
      throw new BadRequestException('该申请状态不可撤回');
    }

    const { error: updateError } = await this.cloudbase
      .from('shift_swaps')
      .update({ status: 3, resolved_at: new Date().toISOString() })
      .eq('id', Number(id));
    if (updateError) throw updateError;
    return { message: '已撤回' };
  }

  // 换班执行前的排班规则校验：模拟交换后的结果，检查规则1/2/3。
  // 必须在 executeSwap 内、真正改库之前调用（发起时不校验，
  // 因为发起后到其他人员排班变化，提前校验不可靠）。
  private async assertSwapRules(swap: any, projectId?: bigint | null) {
    const app = swap.applicantSchedule;
    const tgt = swap.targetSchedule;
    if (!app || !tgt) return;

    const dayOf = (d: string) => new Date(d).toISOString().split('T')[0];
    const appDate = dayOf(app.workDate);
    const tgtDate = dayOf(tgt.workDate);
    const appMonth = appDate.slice(0, 7);
    const tgtMonth = tgtDate.slice(0, 7);
    const appUserId = Number(swap.applicantId);
    const tgtUserId = Number(swap.targetUserId);
    // 交换后：申请人得到对方的班次，对方得到申请人的班次
    const appNewSt = tgt.shiftType ? Number(tgt.shiftType.id) : null;
    const tgtNewSt = app.shiftType ? Number(app.shiftType.id) : null;

    const months = [...new Set([appMonth, tgtMonth])];
    let ruleBuilder: any = this.cloudbase
      .from('schedule_rules')
      .select('month_key,rule_type,shift_type_id,attendance_type,max_count')
      .in('month_key', months);
    ruleBuilder = this.applyProjectFilter(ruleBuilder, projectId);

    const { data: ruleRows, error: ruleError } = await ruleBuilder;
    if (ruleError) throw ruleError;
    const rules = ((ruleRows as any[]) ?? []).filter((r) =>
      months.includes(String(r.month_key)),
    );
    if (rules.length === 0) return;

    let schedBuilder: any = this.cloudbase
      .from('schedules')
      .select('user_id,shift_type_id,work_date,month_key')
      .in('month_key', months);
    schedBuilder = this.applyProjectFilter(schedBuilder, projectId);

    const { data: schedRows, error: schedError } = await schedBuilder;
    if (schedError) throw schedError;
    const rows = (schedRows as any[]) ?? [];

    // 如果还有人员未选择某日期班次，该日期视为仍在排班中，
    // 此时不校验规则3（每天每班次人数下限），避免排班未完成时阻止换班。
    let userBuilder: any = this.cloudbase
      .from('users')
      .select('id')
      .eq('is_admin', false);
    userBuilder = this.applyProjectFilter(userBuilder, projectId);

    const { data: userRows, error: userError } = await userBuilder;
    if (userError) throw userError;
    const nonAdminUserIds = new Set(
      ((userRows as any[]) ?? []).map((u) => Number(u.id)).filter(Boolean),
    );
    const scheduledUsersByDate = new Map<string, Set<number>>();
    for (const r of rows) {
      const date = dayOf(r.work_date);
      if (!scheduledUsersByDate.has(date)) {
        scheduledUsersByDate.set(date, new Set());
      }
      scheduledUsersByDate.get(date)!.add(Number(r.user_id));
    }
    const hasUnscheduledUsers = (date: string) => {
      const scheduled = scheduledUsersByDate.get(date) ?? new Set<number>();
      for (const uid of nonAdminUserIds) {
        if (!scheduled.has(uid)) return true;
      }
      return false;
    };

    // 交换后某一天的 用户->班次 映射
    const dayMapAfterSwap = (date: string) => {
      const m = new Map<number, number | null>();
      for (const r of rows) {
        if (dayOf(r.work_date) === date) {
          m.set(Number(r.user_id), r.shift_type_id ? Number(r.shift_type_id) : null);
        }
      }
      m.set(appUserId, appDate === date ? appNewSt : m.get(appUserId) ?? null);
      m.set(tgtUserId, tgtDate === date ? tgtNewSt : m.get(tgtUserId) ?? null);
      return m;
    };

    // 加载所有班次，建立 id -> 考勤类型 映射
    let stBuilder: any = this.cloudbase
      .from('shift_types')
      .select('id,name,attendance_type');
    stBuilder = this.applyProjectFilter(stBuilder, projectId);

    const { data: shiftTypeRows, error: stError } = await stBuilder;
    if (stError) throw stError;
    const shiftTypeMap = new Map<number, { name: string; attendanceType: number }>();
    for (const st of (shiftTypeRows as any[]) ?? []) {
      shiftTypeMap.set(Number(st.id), {
        name: st.name,
        attendanceType: Number(st.attendance_type),
      });
    }
    const attendanceOf = (stId: number | null) => {
      if (!stId) return null;
      return shiftTypeMap.get(Number(stId))?.attendanceType ?? null;
    };
    const nameOf = (id: number) => shiftTypeMap.get(id)?.name ?? String(id);
    const attendanceName = (type: number) => (type === 1 ? '工作' : '休息');

    // 规则2（每天人数上限）与规则3（每天人数下限）：
    // 只有交换涉及的两个日期的构成会变化，只检查这两天
    for (const date of [appDate, tgtDate]) {
      const dateMonth = date.slice(0, 7);
      const m = dayMapAfterSwap(date);
      const stValues = [...m.values()];
      for (const rule of rules) {
        if (String(rule.month_key) !== dateMonth) continue;
        const maxCount = Number(rule.max_count);
        if (rule.shift_type_id) {
          const stId = Number(rule.shift_type_id);
          const count = stValues.filter((v) => v === stId).length;
          if (Number(rule.rule_type) === 2 && count > maxCount) {
            throw new BadRequestException(
              `${date} 当天【${nameOf(stId)}】最多 ${maxCount} 人，换班后将超出限制`,
            );
          }
          if (Number(rule.rule_type) === 3 && count < maxCount) {
            if (hasUnscheduledUsers(date)) {
              // 该日期仍有人员未选择班次，排班尚未完成，
              // 后续排班会被规则3强制补足，此时不阻止换班。
              continue;
            }
            throw new BadRequestException(
              `${date} 当天【${nameOf(stId)}】至少需要 ${maxCount} 人值班，换班后将无法满足`,
            );
          }
        } else if (rule.attendance_type !== null && rule.attendance_type !== undefined) {
          const at = Number(rule.attendance_type);
          const count = stValues.filter((v) => attendanceOf(v) === at).length;
          if (Number(rule.rule_type) === 2 && count > maxCount) {
            throw new BadRequestException(
              `${date} 当天【${attendanceName(at)}】最多 ${maxCount} 人，换班后将超出限制`,
            );
          }
          if (Number(rule.rule_type) === 3 && count < maxCount) {
            if (hasUnscheduledUsers(date)) {
              continue;
            }
            throw new BadRequestException(
              `${date} 当天【${attendanceName(at)}】至少需要 ${maxCount} 人值班，换班后将无法满足`,
            );
          }
        }
      }
    }

    // 规则1（每人每月数量上限）：分别检查双方在自己月份交换后的数量
    const monthCountAfterSwap = (
      userId: number,
      month: string,
      overrideDate: string,
      overrideSt: number | null,
    ) => {
      const counts = new Map<number, number>();
      const attendanceCounts = new Map<number, number>();
      for (const r of rows) {
        if (String(r.month_key) !== month || Number(r.user_id) !== userId) continue;
        const d = dayOf(r.work_date);
        const st =
          d === overrideDate
            ? overrideSt
            : r.shift_type_id
              ? Number(r.shift_type_id)
              : null;
        if (st) {
          counts.set(st, (counts.get(st) ?? 0) + 1);
          const at = attendanceOf(st);
          if (at !== null) {
            attendanceCounts.set(at, (attendanceCounts.get(at) ?? 0) + 1);
          }
        }
      }
      return { counts, attendanceCounts };
    };

    const parties = [
      { userId: appUserId, month: appMonth, date: appDate, st: appNewSt },
      { userId: tgtUserId, month: tgtMonth, date: tgtDate, st: tgtNewSt },
    ];
    for (const p of parties) {
      const { counts, attendanceCounts } = monthCountAfterSwap(p.userId, p.month, p.date, p.st);
      for (const rule of rules) {
        if (Number(rule.rule_type) !== 1 || String(rule.month_key) !== p.month) continue;
        if (rule.shift_type_id) {
          const stId = Number(rule.shift_type_id);
          const count = counts.get(stId) ?? 0;
          if (count > Number(rule.max_count)) {
            throw new BadRequestException(
              `【${nameOf(stId)}】每人每月最多排 ${rule.max_count} 天，换班后将超出限制`,
            );
          }
        } else if (rule.attendance_type !== null && rule.attendance_type !== undefined) {
          const at = Number(rule.attendance_type);
          const count = attendanceCounts.get(at) ?? 0;
          if (count > Number(rule.max_count)) {
            throw new BadRequestException(
              `【${attendanceName(at)}】每人每月最多排 ${rule.max_count} 天，换班后将超出限制`,
            );
          }
        }
      }
    }
  }

  private async executeSwap(swap: any, projectId?: bigint | null, adminApproved = false) {
    if (!swap.targetSchedule) {
      throw new BadRequestException('公开换班需先被指定对象认领');
    }

    const monthKeyOf = (workDate: string) =>
      new Date(workDate).toISOString().split('T')[0].slice(0, 7);
    await this.assertWindowEditable(monthKeyOf(swap.applicantSchedule.workDate), projectId);
    await this.assertWindowEditable(monthKeyOf(swap.targetSchedule.workDate), projectId);
    await this.assertSwapRules(swap, projectId);

    const applicantShiftTypeId = swap.applicantSchedule?.shiftType?.id ?? null;
    const targetShiftTypeId = swap.targetSchedule?.shiftType?.id ?? null;

    const now = new Date().toISOString();

    let update1: any = this.cloudbase
      .from('schedules')
      .update({
        shift_type_id: targetShiftTypeId,
        source: 1,
        status: 0,
        updated_at: now,
      })
      .eq('id', Number(swap.applicantScheduleId));
    update1 = this.applyProjectFilter(update1, projectId);
    const { error: err1 } = await update1;
    if (err1) throw err1;

    let update2: any = this.cloudbase
      .from('schedules')
      .update({
        shift_type_id: applicantShiftTypeId,
        source: 1,
        status: 0,
        updated_at: now,
      })
      .eq('id', Number(swap.targetScheduleId));
    update2 = this.applyProjectFilter(update2, projectId);
    const { error: err2 } = await update2;
    if (err2) throw err2;

    const { error: err3 } = await this.cloudbase
      .from('shift_swaps')
      .update({
        status: 5,
        admin_approved: adminApproved,
        resolved_at: now,
      })
      .eq('id', Number(swap.id));
    if (err3) throw err3;

    return { message: '换班成功' };
  }
}
