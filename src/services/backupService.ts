import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { db } from '../db/database';
import { getLocalDeviceId } from '../db/deviceContext';
import { mergeEntityCollections } from '../sync/mergeEngine';
import type {
  Account,
  Activity,
  AuditLog,
  CommitteeMember,
  Fund,
  MediaFile,
  MosqueProfile,
  PeriodLock,
  Transaction,
} from '../types/domain';

export const BACKUP_SCHEMA_VERSION = 1;
const LAST_BACKUP_KEY = 'mosque_peace_last_backup_at_v1';

export interface StorageHealthInfo {
  usageBytes: number | null;
  quotaBytes: number | null;
  persisted: boolean | null;
  lastBackupAt: string | null;
  needsBackupReminder: boolean;
}

export type MediaManifestItem = Omit<MediaFile, 'blob'> & {
  archivePath: string;
};

export interface StructuredBackupData {
  schemaVersion: number;
  exportedAt: string;
  deviceId: string;
  tables: {
    mosqueProfile: MosqueProfile[];
    committeeMembers: CommitteeMember[];
    funds: Fund[];
    accounts: Account[];
    activities: Activity[];
    transactions: Transaction[];
    periodLocks: PeriodLock[];
    auditLogs: AuditLog[];
  };
  mediaManifest?: MediaManifestItem[];
}

export interface ParsedBackup {
  kind: 'json' | 'zip';
  data: StructuredBackupData;
  mediaBlobs: Map<string, Blob>; // key = media id
  summary: {
    schemaVersion: number;
    exportedAt: string;
    transactionsCount: number;
    activitiesCount: number;
    membersCount: number;
    mediaCount: number;
  };
}

export function getLastBackupAt(): string | null {
  try {
    return window.localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

export function recordLastBackupNow(): string {
  const now = new Date().toISOString();
  try {
    window.localStorage.setItem(LAST_BACKUP_KEY, now);
  } catch {
    // ignore storage errors
  }
  return now;
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function getStorageHealth(): Promise<StorageHealthInfo> {
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  let persisted: boolean | null = null;

  if (typeof navigator !== 'undefined' && navigator.storage) {
    try {
      if (navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        usageBytes = est.usage ?? null;
        quotaBytes = est.quota ?? null;
      }
      if (navigator.storage.persisted) {
        persisted = await navigator.storage.persisted();
      }
    } catch {
      // ignore
    }
  }

  const lastBackupAt = getLastBackupAt();
  let needsBackupReminder = false;
  if (!lastBackupAt) {
    const txCount = await db.transactions.count();
    needsBackupReminder = txCount > 0;
  } else {
    const ageMs = Date.now() - new Date(lastBackupAt).getTime();
    needsBackupReminder = ageMs > 7 * 24 * 60 * 60 * 1000;
  }

  return {
    usageBytes,
    quotaBytes,
    persisted,
    lastBackupAt,
    needsBackupReminder,
  };
}

async function collectStructuredTables(): Promise<StructuredBackupData['tables']> {
  const [
    mosqueProfile,
    committeeMembers,
    funds,
    accounts,
    activities,
    transactions,
    periodLocks,
    auditLogs,
  ] = await Promise.all([
    db.mosqueProfile.toArray(),
    db.committeeMembers.toArray(),
    db.funds.toArray(),
    db.accounts.toArray(),
    db.activities.toArray(),
    db.transactions.toArray(),
    db.periodLocks.toArray(),
    db.auditLogs.toArray(),
  ]);

  return {
    mosqueProfile,
    committeeMembers,
    funds,
    accounts,
    activities,
    transactions,
    periodLocks,
    auditLogs,
  };
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function extFromMime(mimeType: string): string {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

export async function exportJsonBackup(): Promise<void> {
  const deviceId = await getLocalDeviceId();
  const tables = await collectStructuredTables();
  const payload: StructuredBackupData = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    deviceId,
    tables,
  };

  const jsonBlob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const dateTag = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  triggerDownload(jsonBlob, `mosque-peace-data-${dateTag}.json`);
  recordLastBackupNow();
}

export async function exportZipBackup(): Promise<void> {
  const deviceId = await getLocalDeviceId();
  const [tables, allMedia] = await Promise.all([
    collectStructuredTables(),
    db.mediaFiles.toArray(),
  ]);

  const activeMedia = allMedia.filter((m) => !m.deletedAt);
  const filesMap: Record<string, Uint8Array> = {};
  const mediaManifest: MediaManifestItem[] = [];

  for (const media of activeMedia) {
    const ext = extFromMime(media.mimeType);
    const archivePath = `media/${media.sha256}.${ext}`;
    if (!filesMap[archivePath]) {
      const buf = await media.blob.arrayBuffer();
      filesMap[archivePath] = new Uint8Array(buf);
    }
    const { blob: _blob, ...meta } = media;
    mediaManifest.push({ ...meta, archivePath });
  }

  const dataPayload: StructuredBackupData = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    deviceId,
    tables,
    mediaManifest,
  };

  filesMap['data.json'] = strToU8(JSON.stringify(dataPayload, null, 2));

  const zipped = zipSync(filesMap, { level: 6 });
  const zipArrayBuffer = zipped.buffer.slice(
    zipped.byteOffset,
    zipped.byteOffset + zipped.byteLength,
  ) as ArrayBuffer;
  const zipBlob = new Blob([zipArrayBuffer], { type: 'application/zip' });
  const dateTag = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  triggerDownload(zipBlob, `mosque-peace-backup-lengkap-${dateTag}.zip`);
  recordLastBackupNow();
}

export async function inspectBackupFile(file: File): Promise<ParsedBackup> {
  const lower = file.name.toLowerCase();
  let data: StructuredBackupData;
  const mediaBlobs = new Map<string, Blob>();
  let kind: 'json' | 'zip' = 'json';

  if (lower.endsWith('.zip') || file.type === 'application/zip') {
    kind = 'zip';
    const rawBytes = new Uint8Array(await file.arrayBuffer());
    const entries = unzipSync(rawBytes);
    const dataEntry = entries['data.json'];
    if (!dataEntry) {
      throw new Error('File ZIP tidak valid: data.json tidak ditemukan.');
    }
    data = JSON.parse(strFromU8(dataEntry)) as StructuredBackupData;

    for (const item of data.mediaManifest ?? []) {
      const mediaBytes = entries[item.archivePath];
      if (mediaBytes) {
        const ab = mediaBytes.buffer.slice(
          mediaBytes.byteOffset,
          mediaBytes.byteOffset + mediaBytes.byteLength,
        ) as ArrayBuffer;
        mediaBlobs.set(item.id, new Blob([ab], { type: item.mimeType }));
      }
    }
  } else {
    const text = await file.text();
    data = JSON.parse(text) as StructuredBackupData;
  }

  if (!data || typeof data.schemaVersion !== 'number' || !data.tables) {
    throw new Error('Struktur file backup tidak dikenali.');
  }

  return {
    kind,
    data,
    mediaBlobs,
    summary: {
      schemaVersion: data.schemaVersion,
      exportedAt: data.exportedAt,
      transactionsCount: data.tables.transactions?.length ?? 0,
      activitiesCount: data.tables.activities?.length ?? 0,
      membersCount: data.tables.committeeMembers?.length ?? 0,
      mediaCount: mediaBlobs.size,
    },
  };
}

export async function applyBackupImport(
  parsed: ParsedBackup,
  mode: 'merge' | 'replace',
): Promise<void> {
  const { tables, mediaManifest } = parsed.data;

  await db.transaction(
    'rw',
    [
      db.mosqueProfile,
      db.committeeMembers,
      db.funds,
      db.accounts,
      db.activities,
      db.transactions,
      db.periodLocks,
      db.auditLogs,
      db.mediaFiles,
    ],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.mosqueProfile.clear(),
          db.committeeMembers.clear(),
          db.funds.clear(),
          db.accounts.clear(),
          db.activities.clear(),
          db.transactions.clear(),
          db.periodLocks.clear(),
          db.auditLogs.clear(),
          db.mediaFiles.clear(),
        ]);

        if (tables.mosqueProfile?.length) await db.mosqueProfile.bulkPut(tables.mosqueProfile);
        if (tables.committeeMembers?.length) await db.committeeMembers.bulkPut(tables.committeeMembers);
        if (tables.funds?.length) await db.funds.bulkPut(tables.funds);
        if (tables.accounts?.length) await db.accounts.bulkPut(tables.accounts);
        if (tables.activities?.length) await db.activities.bulkPut(tables.activities);
        if (tables.transactions?.length) await db.transactions.bulkPut(tables.transactions);
        if (tables.periodLocks?.length) await db.periodLocks.bulkPut(tables.periodLocks);
        if (tables.auditLogs?.length) await db.auditLogs.bulkPut(tables.auditLogs);

        const mediaRows: MediaFile[] = [];
        for (const item of mediaManifest ?? []) {
          const blob = parsed.mediaBlobs.get(item.id);
          if (blob) {
            const { archivePath: _ap, ...meta } = item;
            mediaRows.push({ ...meta, blob });
          }
        }
        if (mediaRows.length) await db.mediaFiles.bulkPut(mediaRows);
        return;
      }

      // Merge mode by UUID & updatedAt
      const mergeTable = async <T extends { id: string; updatedAt: string; revision: number; deletedAt?: string | null; createdAt: string; deviceId: string }>(
        tableName: Parameters<typeof mergeEntityCollections>[0],
        dexieTable: { toArray: () => Promise<T[]>; bulkPut: (rows: T[]) => Promise<unknown> },
        incoming: T[] = [],
      ) => {
        if (!incoming.length) return;
        const existing = await dexieTable.toArray();
        const res = mergeEntityCollections(tableName, existing, incoming, null);
        // In import merge mode, newer updatedAt wins for any two-sided differences
        const resolved = res.conflicts.map((c) =>
          c.remote.updatedAt > c.local.updatedAt ? c.remote : c.local,
        );
        const toPut = [...res.toInsertOrUpdateLocal, ...resolved];
        if (toPut.length) await dexieTable.bulkPut(toPut);
      };

      await mergeTable('mosqueProfile', db.mosqueProfile, tables.mosqueProfile);
      await mergeTable('committeeMembers', db.committeeMembers, tables.committeeMembers);
      await mergeTable('funds', db.funds, tables.funds);
      await mergeTable('accounts', db.accounts, tables.accounts);
      await mergeTable('activities', db.activities, tables.activities);
      await mergeTable('transactions', db.transactions, tables.transactions);
      await mergeTable('periodLocks', db.periodLocks, tables.periodLocks);
      await mergeTable('auditLogs', db.auditLogs, tables.auditLogs);

      if (mediaManifest?.length) {
        const existingMediaIds = new Set((await db.mediaFiles.toArray()).map((m) => m.id));
        const newMedia: MediaFile[] = [];
        for (const item of mediaManifest) {
          if (!existingMediaIds.has(item.id)) {
            const blob = parsed.mediaBlobs.get(item.id);
            if (blob) {
              const { archivePath: _ap, ...meta } = item;
              newMedia.push({ ...meta, blob });
            }
          }
        }
        if (newMedia.length) await db.mediaFiles.bulkPut(newMedia);
      }
    },
  );
}
