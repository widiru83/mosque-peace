import { db } from '../db/database';
import { getLocalDeviceId } from '../db/deviceContext';
import {
  assertIntegerRupiah,
  bumpSyncMetadata,
  createSyncMetadata,
  markTombstone,
} from '../db/syncHelpers';
import type {
  Activity,
  ActivityRecurrence,
  ActivityStatus,
  ActivityType,
} from '../types/domain';

export const ROUTINE_CATEGORIES = [
  'Kajian Subuh',
  'TPA/TPQ',
  'Jumat Berkah',
  'Kebersihan',
  'Operasional',
] as const;

export const EVENT_CATEGORIES = [
  'Ramadhan',
  'Idul Adha/Qurban',
  'Maulid',
  'Renovasi',
  'Kegiatan Khusus Lainnya',
] as const;

export interface SaveActivityInput {
  id?: string;
  type: ActivityType;
  title: string;
  category: string;
  budgetTarget: number;
  status: ActivityStatus;
  startDate: string;
  endDate?: string | null;
  startTime?: string;
  endTime?: string;
  isAllDay?: boolean;
  location?: string;
  picName?: string;
  recurrence?: ActivityRecurrence;
  description?: string;
}

export async function saveActivity(
  input: SaveActivityInput,
  actorName = 'Pengurus DKM',
): Promise<Activity> {
  if (!input.title.trim()) {
    throw new Error('Judul kegiatan wajib diisi.');
  }
  const budgetTarget = assertIntegerRupiah(input.budgetTarget);
  const deviceId = await getLocalDeviceId();

  const normalizedRecurrence: ActivityRecurrence | undefined =
    input.recurrence && input.recurrence.frequency !== 'none'
      ? input.recurrence
      : input.recurrence?.frequency === 'none'
        ? { frequency: 'none' }
        : undefined;

  return db.transaction('rw', [db.activities, db.auditLogs], async () => {
    if (input.id) {
      const existing = await db.activities.get(input.id);
      if (!existing || existing.deletedAt) {
        throw new Error('Kegiatan tidak ditemukan.');
      }
      const updated: Activity = {
        ...bumpSyncMetadata(existing, deviceId),
        type: input.type,
        title: input.title.trim(),
        category: input.category.trim(),
        budgetTarget,
        status: input.status,
        startDate: input.startDate,
        endDate: input.endDate || null,
        startTime: input.isAllDay ? undefined : input.startTime?.trim() || undefined,
        endTime: input.isAllDay ? undefined : input.endTime?.trim() || undefined,
        isAllDay: input.isAllDay ?? (!input.startTime && !input.endTime),
        location: input.location?.trim() || undefined,
        picName: input.picName?.trim() || undefined,
        recurrence: normalizedRecurrence,
        description: input.description?.trim() || '',
      };
      await db.activities.put(updated);
      await db.auditLogs.add({
        ...createSyncMetadata(deviceId),
        entityType: 'activity',
        entityId: updated.id,
        action: 'update',
        actorName,
        summary: `Perbarui kegiatan ${updated.type}: ${updated.title}.`,
      });
      return updated;
    }

    const created: Activity = {
      ...createSyncMetadata(deviceId),
      type: input.type,
      title: input.title.trim(),
      category: input.category.trim(),
      budgetTarget,
      status: input.status,
      startDate: input.startDate,
      endDate: input.endDate || null,
      startTime: input.isAllDay ? undefined : input.startTime?.trim() || undefined,
      endTime: input.isAllDay ? undefined : input.endTime?.trim() || undefined,
      isAllDay: input.isAllDay ?? (!input.startTime && !input.endTime),
      location: input.location?.trim() || undefined,
      picName: input.picName?.trim() || undefined,
      recurrence: normalizedRecurrence,
      description: input.description?.trim() || '',
    };
    await db.activities.add(created);
    await db.auditLogs.add({
      ...createSyncMetadata(deviceId),
      entityType: 'activity',
      entityId: created.id,
      action: 'create',
      actorName,
      summary: `Tambah kegiatan ${created.type}: ${created.title} (RAB Rp ${budgetTarget.toLocaleString('id-ID')}).`,
    });
    return created;
  });
}

export async function softDeleteActivity(
  id: string,
  actorName = 'Pengurus DKM',
): Promise<void> {
  const deviceId = await getLocalDeviceId();
  await db.transaction('rw', [db.activities, db.auditLogs], async () => {
    const existing = await db.activities.get(id);
    if (!existing || existing.deletedAt) return;
    await db.activities.put(markTombstone(existing, deviceId));
    await db.auditLogs.add({
      ...createSyncMetadata(deviceId),
      entityType: 'activity',
      entityId: id,
      action: 'soft_delete',
      actorName,
      summary: `Hapus kegiatan: ${existing.title} (soft delete).`,
    });
  });
}
