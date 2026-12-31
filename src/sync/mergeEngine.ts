import type { SyncMetadata } from '../types/domain';

export type TableKey =
  | 'mosqueProfile'
  | 'committeeMembers'
  | 'funds'
  | 'accounts'
  | 'activities'
  | 'transactions'
  | 'periodLocks'
  | 'auditLogs';

export interface SyncConflict<T extends SyncMetadata = SyncMetadata> {
  table: TableKey;
  id: string;
  local: T;
  remote: T;
}

export interface MergeResult<T extends SyncMetadata> {
  merged: T[];
  toInsertOrUpdateLocal: T[];
  toPushRemoteCount: number;
  conflicts: SyncConflict<T>[];
}

function isRecordEqual<T extends SyncMetadata>(a: T, b: T): boolean {
  return (
    a.updatedAt === b.updatedAt &&
    a.revision === b.revision &&
    (a.deletedAt ?? null) === (b.deletedAt ?? null)
  );
}

/**
 * Merges a local and remote collection of sync-ready entities by UUID.
 * - New remote records are added locally.
 * - New local records are preserved for push to remote.
 * - Tombstones (`deletedAt`) propagate cleanly when only one side changed since `lastSyncedAt`.
 * - Two-sided edits since `lastSyncedAt` are surfaced as explicit conflicts instead of silent overwrites.
 */
export function mergeEntityCollections<T extends SyncMetadata>(
  table: TableKey,
  localRecords: T[],
  remoteRecords: T[],
  lastSyncedAt?: string | null,
): MergeResult<T> {
  const localMap = new Map(localRecords.map((r) => [r.id, r]));
  const remoteMap = new Map(remoteRecords.map((r) => [r.id, r]));
  const allIds = new Set([...localMap.keys(), ...remoteMap.keys()]);

  const merged: T[] = [];
  const toInsertOrUpdateLocal: T[] = [];
  const conflicts: SyncConflict<T>[] = [];
  let toPushRemoteCount = 0;

  for (const id of allIds) {
    const local = localMap.get(id);
    const remote = remoteMap.get(id);

    if (!local && remote) {
      merged.push(remote);
      toInsertOrUpdateLocal.push(remote);
      continue;
    }

    if (local && !remote) {
      merged.push(local);
      toPushRemoteCount += 1;
      continue;
    }

    if (local && remote) {
      if (isRecordEqual(local, remote)) {
        merged.push(local);
        continue;
      }

      const localChanged = !lastSyncedAt || local.updatedAt > lastSyncedAt;
      const remoteChanged = !lastSyncedAt || remote.updatedAt > lastSyncedAt;

      if (localChanged && remoteChanged) {
        conflicts.push({ table, id, local, remote });
        merged.push(local); // Hold local until user resolves conflict
        continue;
      }

      if (remoteChanged && !localChanged) {
        merged.push(remote);
        toInsertOrUpdateLocal.push(remote);
        continue;
      }

      // Only local changed since lastSyncedAt
      merged.push(local);
      toPushRemoteCount += 1;
    }
  }

  return {
    merged,
    toInsertOrUpdateLocal,
    toPushRemoteCount,
    conflicts,
  };
}

export function applyConflictResolutions<T extends SyncMetadata>(
  merged: T[],
  conflicts: SyncConflict<T>[],
  choices: Record<string, 'local' | 'remote'>,
): { resolvedRecords: T[]; updatedLocalRecords: T[] } {
  const conflictMap = new Map(conflicts.map((c) => [c.id, c]));
  const updatedLocalRecords: T[] = [];

  const resolvedRecords = merged.map((record) => {
    const conflict = conflictMap.get(record.id);
    if (!conflict) return record;
    const choice = choices[record.id] ?? 'local';
    if (choice === 'remote') {
      updatedLocalRecords.push(conflict.remote);
      return conflict.remote;
    }
    return conflict.local;
  });

  return { resolvedRecords, updatedLocalRecords };
}
