/**
 * Base metadata required on every sync-ready entity stored in IndexedDB.
 * Uses UUID v4 identifiers, UTC ISO-8601 timestamps, device provenance,
 * monotonically increasing revision, and soft-delete tombstone.
 */
export interface SyncMetadata {
  id: string;
  createdAt: string;
  updatedAt: string;
  deviceId: string;
  revision: number;
  deletedAt?: string | null;
}

export interface MosqueProfile extends SyncMetadata {
  name: string;
  address: string;
  contactPhone: string;
  contactEmail?: string;
  bankAccountInfo?: string;
  qrisInfo?: string;
  logoBlobId?: string | null;
}

export type CommitteeRole =
  | 'Ketua DKM'
  | 'Sekretaris'
  | 'Bendahara'
  | 'Koordinator'
  | 'Penandatangan';

export interface CommitteeMember extends SyncMetadata {
  name: string;
  role: CommitteeRole;
  isActive: boolean;
  isSigner?: boolean;
  signatureOrder: number;
  phone?: string;
}

export type FundCode = 'operational' | 'restricted' | 'zis' | 'custom';

export interface Fund extends SyncMetadata {
  code: FundCode;
  name: string;
  description?: string;
  isDefault: boolean;
  sortOrder: number;
}

export type AccountType = 'cash' | 'bank' | 'qris';

export interface Account extends SyncMetadata {
  type: AccountType;
  name: string;
  accountNumber?: string;
  isDefault: boolean;
  sortOrder: number;
}

export type ActivityType = 'routine' | 'event';
export type ActivityStatus = 'planned' | 'ongoing' | 'completed' | 'cancelled';
export type RecurrenceFrequency = 'none' | 'daily' | 'weekly' | 'monthly';

export interface ActivityRecurrence {
  frequency: RecurrenceFrequency;
  daysOfWeek?: number[]; // 0=Sun .. 6=Sat
  dayOfMonth?: number; // 1..31
  untilDate?: string; // YYYY-MM-DD
}

export interface Activity extends SyncMetadata {
  type: ActivityType;
  title: string;
  category: string;
  budgetTarget: number; // integer Rupiah
  status: ActivityStatus;
  startDate: string; // YYYY-MM-DD or ISO UTC
  endDate?: string | null;
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  isAllDay?: boolean;
  location?: string;
  picName?: string;
  recurrence?: ActivityRecurrence;
  description?: string;
}

export type TransactionType = 'income' | 'expense' | 'transfer';
export type TransactionStatus = 'posted' | 'void';

export interface Transaction extends SyncMetadata {
  date: string; // YYYY-MM-DD
  type: TransactionType;
  amount: number; // integer Rupiah (must be >= 0, no floating point)
  fundId: string;
  accountId: string;
  toAccountId?: string | null; // required when type === 'transfer'
  activityId?: string | null;
  category: string;
  picName: string;
  receiptNumber: string;
  notes?: string;
  status: TransactionStatus;
  voidReason?: string | null;
  voidedAt?: string | null;
}

export type MediaKind = 'activity' | 'receipt' | 'logo';

export interface MediaFile extends SyncMetadata {
  kind: MediaKind;
  linkedEntityId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  blob: Blob;
  caption?: string;
}

export interface PeriodLock extends SyncMetadata {
  monthKey: string; // YYYY-MM
  lockedAt: string; // ISO UTC
  lockedBy: string;
  notes?: string;
}

export type AuditAction =
  | 'create'
  | 'update'
  | 'void'
  | 'soft_delete'
  | 'lock_period'
  | 'unlock_period'
  | 'seed';

export interface AuditLog extends SyncMetadata {
  entityType: string;
  entityId: string;
  action: AuditAction;
  actorName: string;
  summary: string;
  metadataJson?: string;
}

export type SyncProvider = 'none' | 'google_drive' | 'custom';

export interface SyncState {
  id: string; // singleton or device-scoped key, e.g. 'local'
  deviceId: string;
  lastSyncedAt?: string | null;
  remoteFolderId?: string | null;
  provider: SyncProvider;
  updatedAt: string;
}
