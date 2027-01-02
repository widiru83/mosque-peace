import { db } from '../db/database';
import {
  getCachedGoogleDriveToken,
  getIsApplyingRemoteSync,
  syncWithGoogleDrive,
  type SyncStatusType,
} from './googleDriveSync';

export const AUTO_SYNC_INTERVAL_MS = 15 * 60 * 1000;
export const AUTO_SYNC_DEBOUNCE_MS = 2500;

type MutationListener = () => void;

const listeners = new Set<MutationListener>();
let hooksInitialized = false;

function notifyListeners(): void {
  if (getIsApplyingRemoteSync()) return;
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Registers Dexie creating/updating/deleting hooks once across all synced tables
 * so any local create, update, or delete can trigger background Google Drive sync.
 */
export function ensureAutoSyncHooks(): void {
  if (hooksInitialized) return;
  hooksInitialized = true;

  const syncedTables = [
    db.mosqueProfile,
    db.committeeMembers,
    db.funds,
    db.accounts,
    db.activities,
    db.transactions,
    db.mediaFiles,
    db.periodLocks,
    db.auditLogs,
  ];

  for (const table of syncedTables) {
    table.hook('creating', () => {
      queueMicrotask(notifyListeners);
    });
    table.hook('updating', () => {
      queueMicrotask(notifyListeners);
    });
    table.hook('deleting', () => {
      queueMicrotask(notifyListeners);
    });
  }
}

export function subscribeLocalMutations(listener: MutationListener): () => void {
  ensureAutoSyncHooks();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

let isBackgroundSyncRunning = false;
let pendingResync = false;

export async function runBackgroundGoogleDriveSync(
  onStatusChange: (status: SyncStatusType) => void,
): Promise<void> {
  if (isBackgroundSyncRunning) {
    pendingResync = true;
    return;
  }

  const syncMeta = await db.syncState.get('local');
  if (syncMeta?.provider !== 'google_drive') {
    return;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    onStatusChange('Perlu Sync');
    return;
  }

  const token = getCachedGoogleDriveToken();
  if (!token) {
    onStatusChange('Perlu Sync');
    return;
  }

  isBackgroundSyncRunning = true;
  onStatusChange('Sedang Menyinkronkan');

  try {
    const result = await syncWithGoogleDrive(token);
    onStatusChange(result.status === 'conflicts' ? 'Konflik' : 'Tersinkron');
  } catch {
    onStatusChange('Perlu Sync');
  } finally {
    isBackgroundSyncRunning = false;
    if (pendingResync) {
      pendingResync = false;
      window.setTimeout(() => {
        void runBackgroundGoogleDriveSync(onStatusChange);
      }, 1000);
    }
  }
}
