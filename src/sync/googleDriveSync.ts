import { db } from '../db/database';
import { getLocalDeviceId } from '../db/deviceContext';
import { nowUtcIso } from '../db/syncHelpers';
import type {
  Account,
  Activity,
  AuditLog,
  CommitteeMember,
  Fund,
  MediaFile,
  MosqueProfile,
  PeriodLock,
  SyncMetadata,
  Transaction,
} from '../types/domain';
import {
  applyConflictResolutions,
  mergeEntityCollections,
  type SyncConflict,
  type TableKey,
} from './mergeEngine';

export type SyncStatusType =
  | 'Lokal Saja'
  | 'Tersinkron'
  | 'Perlu Sync'
  | 'Sedang Menyinkronkan'
  | 'Konflik';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const TOKEN_STORAGE_KEY = 'mosque_peace_gdrive_token_v1';
const SYNC_FOLDER_NAME = 'MosquePeace_Sync';
const MEDIA_FOLDER_NAME = 'media';
const STATE_FILE_NAME = 'mosque-peace-state.json';

let isApplyingRemoteSync = false;

export function getIsApplyingRemoteSync(): boolean {
  return isApplyingRemoteSync;
}

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}

interface GisWindow {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          callback: (resp: GisTokenResponse) => void;
        }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
      };
    };
  };
}

export interface RemoteMediaManifestItem extends Omit<MediaFile, 'blob'> {
  driveFileName: string; // {sha256}.{ext}
}

export interface RemoteStatePayload {
  schemaVersion: number;
  syncedAt: string;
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
  mediaManifest: RemoteMediaManifestItem[];
}

export type SyncExecutionResult =
  | {
      status: 'synced';
      syncedAt: string;
      pulledCount: number;
      pushedMediaCount: number;
    }
  | {
      status: 'conflicts';
      conflicts: SyncConflict[];
      completeWithChoices: (
        choices: Record<string, 'local' | 'remote'>,
      ) => Promise<SyncExecutionResult>;
    };

export const DEFAULT_GOOGLE_CLIENT_ID =
  '520684191850-o08ko57p4f2gfa8e41qomn5ooas1h11d.apps.googleusercontent.com';

export function getGoogleClientId(): string {
  const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  if (envId) return envId;
  return DEFAULT_GOOGLE_CLIENT_ID;
}

export function getCachedGoogleDriveToken(): string | null {
  try {
    const raw = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: unknown; expiresAt?: unknown };
    if (
      typeof parsed.token === 'string' &&
      parsed.token.length > 0 &&
      typeof parsed.expiresAt === 'number' &&
      parsed.expiresAt > Date.now()
    ) {
      return parsed.token;
    }
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
  return null;
}

function saveCachedGoogleDriveToken(token: string, expiresInSeconds?: number): void {
  try {
    const ttlSeconds = Math.max(60, (expiresInSeconds ?? 3600) - 120);
    window.localStorage.setItem(
      TOKEN_STORAGE_KEY,
      JSON.stringify({ token, expiresAt: Date.now() + ttlSeconds * 1000 }),
    );
  } catch {
    // ignore
  }
}

export function clearCachedGoogleDriveToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function loadGisScript(): Promise<void> {
  const w = window as unknown as GisWindow;
  if (w.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-mp-gis="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Gagal memuat Google GIS.')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.mpGis = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Gagal memuat skrip Google Identity Services.'));
    document.head.appendChild(script);
  });
}

export async function requestGoogleDriveToken(): Promise<string> {
  const cached = getCachedGoogleDriveToken();
  if (cached) {
    return cached;
  }

  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error('Google Client ID belum dikonfigurasi.');
  }
  await loadGisScript();
  const w = window as unknown as GisWindow;
  const oauth2 = w.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services tidak tersedia di browser ini.');
  }

  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Otorisasi Google Drive dibatalkan.'));
          return;
        }
        saveCachedGoogleDriveToken(resp.access_token, resp.expires_in);
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

async function driveFetch(token: string, url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    if (res.status === 401) {
      clearCachedGoogleDriveToken();
    }
    const msg = await res.text().catch(() => res.statusText);
    throw new Error(`Google Drive API error (${res.status}): ${msg}`);
  }
  return res;
}

async function findOrCreateFolder(
  token: string,
  name: string,
  parentId?: string,
): Promise<string> {
  const qParts = [
    `name = '${name}'`,
    `mimeType = 'application/vnd.google-apps.folder'`,
    'trashed = false',
  ];
  if (parentId) qParts.push(`'${parentId}' in parents`);

  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    qParts.join(' and '),
  )}&fields=files(id,name)&spaces=drive`;

  const searchRes = await driveFetch(token, searchUrl);
  const searchJson = (await searchRes.json()) as { files?: { id: string; name: string }[] };
  if (searchJson.files && searchJson.files.length > 0) {
    return searchJson.files[0].id;
  }

  const createRes = await driveFetch(token, 'https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

async function findFileInFolder(
  token: string,
  name: string,
  folderId: string,
): Promise<{ id: string; name: string } | null> {
  const q = `name = '${name}' and '${folderId}' in parents and trashed = false`;
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    q,
  )}&fields=files(id,name)&spaces=drive`;
  const res = await driveFetch(token, url);
  const json = (await res.json()) as { files?: { id: string; name: string }[] };
  return json.files?.[0] ?? null;
}

async function listFolderFiles(
  token: string,
  folderId: string,
): Promise<Map<string, string>> {
  const q = `'${folderId}' in parents and trashed = false`;
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    q,
  )}&fields=files(id,name)&pageSize=1000&spaces=drive`;
  const res = await driveFetch(token, url);
  const json = (await res.json()) as { files?: { id: string; name: string }[] };
  return new Map((json.files ?? []).map((f) => [f.name, f.id]));
}

async function uploadMultipartFile(
  token: string,
  params: {
    name: string;
    folderId: string;
    existingFileId?: string | null;
    mimeType: string;
    body: Blob | string;
  },
): Promise<string> {
  const boundary = `mp_boundary_${Date.now()}`;
  const metadata = params.existingFileId
    ? { name: params.name, mimeType: params.mimeType }
    : { name: params.name, mimeType: params.mimeType, parents: [params.folderId] };

  const metaPart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
    metadata,
  )}\r\n--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`;
  const endPart = `\r\n--${boundary}--`;

  const bodyBlob = new Blob([metaPart, params.body, endPart], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const url = params.existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${params.existingFileId}?uploadType=multipart`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';

  const res = await driveFetch(token, url, {
    method: params.existingFileId ? 'PATCH' : 'POST',
    body: bodyBlob,
  });
  const json = (await res.json()) as { id: string };
  return json.id;
}

function extFromMime(mimeType: string): string {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

export async function syncWithGoogleDrive(token: string): Promise<SyncExecutionResult> {
  const deviceId = await getLocalDeviceId();
  const syncMeta = await db.syncState.get('local');
  const lastSyncedAt = syncMeta?.lastSyncedAt ?? null;

  const rootFolderId = await findOrCreateFolder(token, SYNC_FOLDER_NAME);
  const mediaFolderId = await findOrCreateFolder(token, MEDIA_FOLDER_NAME, rootFolderId);
  const stateFile = await findFileInFolder(token, STATE_FILE_NAME, rootFolderId);

  let remoteState: RemoteStatePayload | null = null;
  if (stateFile) {
    const dlRes = await driveFetch(
      token,
      `https://www.googleapis.com/drive/v3/files/${stateFile.id}?alt=media`,
    );
    remoteState = (await dlRes.json()) as RemoteStatePayload;
  }

  const [
    localProfile,
    localMembers,
    localFunds,
    localAccounts,
    localActivities,
    localTxs,
    localLocks,
    localLogs,
    localMedia,
  ] = await Promise.all([
    db.mosqueProfile.toArray(),
    db.committeeMembers.toArray(),
    db.funds.toArray(),
    db.accounts.toArray(),
    db.activities.toArray(),
    db.transactions.toArray(),
    db.periodLocks.toArray(),
    db.auditLogs.toArray(),
    db.mediaFiles.toArray(),
  ]);

  const isFreshLocalSeed =
    !lastSyncedAt &&
    remoteState !== null &&
    localTxs.length === 0 &&
    localActivities.length === 0 &&
    localMembers.length === 0 &&
    localLocks.length === 0 &&
    localMedia.length === 0;

  const rt = remoteState?.tables;
  const rProfile = mergeEntityCollections(
    'mosqueProfile',
    isFreshLocalSeed ? [] : localProfile,
    rt?.mosqueProfile ?? [],
    lastSyncedAt,
  );
  const rMembers = mergeEntityCollections('committeeMembers', localMembers, rt?.committeeMembers ?? [], lastSyncedAt);
  const rFunds = mergeEntityCollections(
    'funds',
    isFreshLocalSeed ? [] : localFunds,
    rt?.funds ?? [],
    lastSyncedAt,
  );
  const rAccounts = mergeEntityCollections(
    'accounts',
    isFreshLocalSeed ? [] : localAccounts,
    rt?.accounts ?? [],
    lastSyncedAt,
  );
  const rActivities = mergeEntityCollections('activities', localActivities, rt?.activities ?? [], lastSyncedAt);
  const rTxs = mergeEntityCollections('transactions', localTxs, rt?.transactions ?? [], lastSyncedAt);
  const rLocks = mergeEntityCollections('periodLocks', localLocks, rt?.periodLocks ?? [], lastSyncedAt);
  const rLogs = mergeEntityCollections(
    'auditLogs',
    isFreshLocalSeed ? [] : localLogs,
    rt?.auditLogs ?? [],
    lastSyncedAt,
  );

  const allConflicts: SyncConflict[] = [
    ...rProfile.conflicts,
    ...rMembers.conflicts,
    ...rFunds.conflicts,
    ...rAccounts.conflicts,
    ...rActivities.conflicts,
    ...rTxs.conflicts,
    ...rLocks.conflicts,
    ...rLogs.conflicts,
  ];

  const finalizeSync = async (
    choices: Record<string, 'local' | 'remote'> = {},
  ): Promise<SyncExecutionResult> => {
    const pickChoices = <T extends SyncMetadata>(
      merged: T[],
      table: TableKey,
      conflicts: SyncConflict<T>[],
    ) => {
      const relevant = conflicts.filter((c) => c.table === table);
      return applyConflictResolutions(merged, relevant, choices);
    };

    const fProfile = pickChoices(rProfile.merged, 'mosqueProfile', rProfile.conflicts);
    const fMembers = pickChoices(rMembers.merged, 'committeeMembers', rMembers.conflicts);
    const fFunds = pickChoices(rFunds.merged, 'funds', rFunds.conflicts);
    const fAccounts = pickChoices(rAccounts.merged, 'accounts', rAccounts.conflicts);
    const fActivities = pickChoices(rActivities.merged, 'activities', rActivities.conflicts);
    const fTxs = pickChoices(rTxs.merged, 'transactions', rTxs.conflicts);
    const fLocks = pickChoices(rLocks.merged, 'periodLocks', rLocks.conflicts);
    const fLogs = pickChoices(rLogs.merged, 'auditLogs', rLogs.conflicts);

    const localMediaById = new Map(localMedia.map((m) => [m.id, m]));
    const remoteFilesIndex = await listFolderFiles(token, mediaFolderId);

    // Download missing remote media files
    const downloadedMedia: MediaFile[] = [];
    for (const item of remoteState?.mediaManifest ?? []) {
      if (item.deletedAt || localMediaById.has(item.id)) continue;
      const driveFileId = remoteFilesIndex.get(item.driveFileName);
      if (!driveFileId) continue;
      const blobRes = await driveFetch(
        token,
        `https://www.googleapis.com/drive/v3/files/${driveFileId}?alt=media`,
      );
      const blob = await blobRes.blob();
      const { driveFileName: _dfn, ...meta } = item;
      downloadedMedia.push({ ...meta, blob });
    }

    // Upload only local media whose sha256 file does not yet exist in Drive media folder
    let pushedMediaCount = 0;
    const remoteManifest: RemoteMediaManifestItem[] = [];
    const combinedMedia = [...localMedia, ...downloadedMedia];

    for (const media of combinedMedia) {
      if (media.deletedAt) continue;
      const driveFileName = `${media.sha256}.${extFromMime(media.mimeType)}`;
      if (!remoteFilesIndex.has(driveFileName)) {
        const uploadedId = await uploadMultipartFile(token, {
          name: driveFileName,
          folderId: mediaFolderId,
          mimeType: media.mimeType,
          body: media.blob,
        });
        remoteFilesIndex.set(driveFileName, uploadedId);
        pushedMediaCount += 1;
      }
      const { blob: _b, ...meta } = media;
      remoteManifest.push({ ...meta, driveFileName });
    }

    const syncedAt = nowUtcIso();
    const nextRemotePayload: RemoteStatePayload = {
      schemaVersion: 1,
      syncedAt,
      deviceId,
      tables: {
        mosqueProfile: fProfile.resolvedRecords,
        committeeMembers: fMembers.resolvedRecords,
        funds: fFunds.resolvedRecords,
        accounts: fAccounts.resolvedRecords,
        activities: fActivities.resolvedRecords,
        transactions: fTxs.resolvedRecords,
        periodLocks: fLocks.resolvedRecords,
        auditLogs: fLogs.resolvedRecords,
      },
      mediaManifest: remoteManifest,
    };

    await uploadMultipartFile(token, {
      name: STATE_FILE_NAME,
      folderId: rootFolderId,
      existingFileId: stateFile?.id ?? null,
      mimeType: 'application/json',
      body: JSON.stringify(nextRemotePayload),
    });

    // Apply pulled records and conflict resolutions atomically to IndexedDB
    isApplyingRemoteSync = true;
    try {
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
          db.syncState,
        ],
        async () => {
          if (isFreshLocalSeed) {
            await Promise.all([
              db.mosqueProfile.clear(),
              db.funds.clear(),
              db.accounts.clear(),
              db.auditLogs.clear(),
            ]);
          }

          const putAll = async <T>(
            table: { bulkPut: (rows: T[]) => Promise<unknown> },
            a: T[],
            b: T[],
          ) => {
            const combined = [...a, ...b];
            if (combined.length) await table.bulkPut(combined);
          };

          await putAll(db.mosqueProfile, rProfile.toInsertOrUpdateLocal, fProfile.updatedLocalRecords);
          await putAll(db.committeeMembers, rMembers.toInsertOrUpdateLocal, fMembers.updatedLocalRecords);
          await putAll(db.funds, rFunds.toInsertOrUpdateLocal, fFunds.updatedLocalRecords);
          await putAll(db.accounts, rAccounts.toInsertOrUpdateLocal, fAccounts.updatedLocalRecords);
          await putAll(db.activities, rActivities.toInsertOrUpdateLocal, fActivities.updatedLocalRecords);
          await putAll(db.transactions, rTxs.toInsertOrUpdateLocal, fTxs.updatedLocalRecords);
          await putAll(db.periodLocks, rLocks.toInsertOrUpdateLocal, fLocks.updatedLocalRecords);
          await putAll(db.auditLogs, rLogs.toInsertOrUpdateLocal, fLogs.updatedLocalRecords);
          if (downloadedMedia.length) await db.mediaFiles.bulkPut(downloadedMedia);

          await db.syncState.put({
            id: 'local',
            deviceId,
            lastSyncedAt: syncedAt,
            remoteFolderId: rootFolderId,
            provider: 'google_drive',
            updatedAt: syncedAt,
          });
        },
      );
    } finally {
      isApplyingRemoteSync = false;
    }

    const pulledCount =
      rProfile.toInsertOrUpdateLocal.length +
      rMembers.toInsertOrUpdateLocal.length +
      rFunds.toInsertOrUpdateLocal.length +
      rAccounts.toInsertOrUpdateLocal.length +
      rActivities.toInsertOrUpdateLocal.length +
      rTxs.toInsertOrUpdateLocal.length +
      rLocks.toInsertOrUpdateLocal.length +
      rLogs.toInsertOrUpdateLocal.length +
      downloadedMedia.length;

    return { status: 'synced', syncedAt, pulledCount, pushedMediaCount };
  };

  if (allConflicts.length > 0) {
    return {
      status: 'conflicts',
      conflicts: allConflicts,
      completeWithChoices: finalizeSync,
    };
  }

  return finalizeSync({});
}
