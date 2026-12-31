import type { SyncMetadata } from '../types/domain';

export function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // RFC4122 v4 fallback
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function nowUtcIso(): string {
  return new Date().toISOString();
}

export function createSyncMetadata(deviceId: string): SyncMetadata {
  const now = nowUtcIso();
  return {
    id: generateUuidV4(),
    createdAt: now,
    updatedAt: now,
    deviceId,
    revision: 1,
    deletedAt: null,
  };
}

export function bumpSyncMetadata<T extends SyncMetadata>(entity: T, deviceId: string): T {
  return {
    ...entity,
    updatedAt: nowUtcIso(),
    deviceId,
    revision: entity.revision + 1,
  };
}

export function markTombstone<T extends SyncMetadata>(entity: T, deviceId: string): T {
  const now = nowUtcIso();
  return {
    ...entity,
    updatedAt: now,
    deletedAt: now,
    deviceId,
    revision: entity.revision + 1,
  };
}

export function assertIntegerRupiah(amount: number): number {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error(`Nominal Rupiah harus bilangan bulat >= 0 (diterima: ${amount})`);
  }
  return amount;
}
