import Dexie, { type Table } from 'dexie';
import type {
  Account,
  Activity,
  AuditLog,
  CommitteeMember,
  Fund,
  MediaFile,
  MosqueProfile,
  PeriodLock,
  SyncState,
  Transaction,
} from '../types/domain';

export class MosquePeaceDB extends Dexie {
  mosqueProfile!: Table<MosqueProfile, string>;
  committeeMembers!: Table<CommitteeMember, string>;
  funds!: Table<Fund, string>;
  accounts!: Table<Account, string>;
  activities!: Table<Activity, string>;
  transactions!: Table<Transaction, string>;
  mediaFiles!: Table<MediaFile, string>;
  periodLocks!: Table<PeriodLock, string>;
  auditLogs!: Table<AuditLog, string>;
  syncState!: Table<SyncState, string>;

  constructor() {
    super('mosque_peace_db');

    this.version(1).stores({
      mosqueProfile: 'id, updatedAt, deletedAt',
      committeeMembers: 'id, role, isActive, signatureOrder, updatedAt, deletedAt',
      funds: 'id, code, sortOrder, isDefault, updatedAt, deletedAt',
      accounts: 'id, type, sortOrder, isDefault, updatedAt, deletedAt',
      activities: 'id, type, status, startDate, updatedAt, deletedAt',
      transactions:
        'id, date, type, fundId, accountId, toAccountId, activityId, status, receiptNumber, updatedAt, deletedAt',
      mediaFiles: 'id, kind, linkedEntityId, sha256, createdAt, updatedAt, deletedAt',
      periodLocks: 'id, &monthKey, lockedAt, updatedAt, deletedAt',
      auditLogs: 'id, entityType, entityId, action, createdAt, updatedAt, deletedAt',
      syncState: 'id, deviceId, updatedAt',
    });

    // Safe additive index upgrade for high-volume cashbook queries
    this.version(2).stores({
      transactions:
        'id, date, type, fundId, accountId, toAccountId, activityId, status, receiptNumber, updatedAt, deletedAt, [date+status], [fundId+date]',
    });
  }
}

export const db = new MosquePeaceDB();
