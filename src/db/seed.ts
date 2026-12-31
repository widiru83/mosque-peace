import { db } from './database';
import { createSyncMetadata, generateUuidV4, nowUtcIso } from './syncHelpers';
import type { Account, AuditLog, Fund, MosqueProfile, SyncState } from '../types/domain';

const LOCAL_SYNC_KEY = 'local';

let seedPromise: Promise<SyncState> | null = null;

/**
 * Ensures initial sync state, default funds, default accounts,
 * and a starter mosque profile exist in IndexedDB.
 * Safe to call multiple times; executes idempotently.
 */
export function ensureDatabaseSeeded(): Promise<SyncState> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<SyncState> {
  return db.transaction(
    'rw',
    [db.syncState, db.funds, db.accounts, db.mosqueProfile, db.auditLogs],
    async () => {
      let sync = await db.syncState.get(LOCAL_SYNC_KEY);
      if (!sync) {
        sync = {
          id: LOCAL_SYNC_KEY,
          deviceId: generateUuidV4(),
          lastSyncedAt: null,
          remoteFolderId: null,
          provider: 'none',
          updatedAt: nowUtcIso(),
        };
        await db.syncState.put(sync);
      }

      const deviceId = sync.deviceId;
      const existingFundCount = await db.funds.count();
      if (existingFundCount === 0) {
        const defaultFunds: Fund[] = [
          {
            ...createSyncMetadata(deviceId),
            code: 'operational',
            name: 'Kas Operasional / Infaq Umum',
            description: 'Dana operasional rutin masjid, listrik, air, kebersihan, dan honorarium.',
            isDefault: true,
            sortOrder: 1,
          },
          {
            ...createSyncMetadata(deviceId),
            code: 'restricted',
            name: 'Dana Terikat / Pembangunan & Event',
            description: 'Dana amanah khusus renovasi, pembangunan, dan kegiatan besar masjid.',
            isDefault: true,
            sortOrder: 2,
          },
          {
            ...createSyncMetadata(deviceId),
            code: 'zis',
            name: 'Dana ZIS / Zakat',
            description: 'Penghimpunan dan penyaluran Zakat, Infaq Terikat Sosial, dan Sedekah.',
            isDefault: true,
            sortOrder: 3,
          },
        ];
        await db.funds.bulkAdd(defaultFunds);
      }

      const existingAccountCount = await db.accounts.count();
      if (existingAccountCount === 0) {
        const defaultAccounts: Account[] = [
          {
            ...createSyncMetadata(deviceId),
            type: 'cash',
            name: 'Kas Tunai',
            isDefault: true,
            sortOrder: 1,
          },
          {
            ...createSyncMetadata(deviceId),
            type: 'bank',
            name: 'Rekening Bank',
            isDefault: true,
            sortOrder: 2,
          },
          {
            ...createSyncMetadata(deviceId),
            type: 'qris',
            name: 'QRIS',
            isDefault: true,
            sortOrder: 3,
          },
        ];
        await db.accounts.bulkAdd(defaultAccounts);
      }

      const existingProfileCount = await db.mosqueProfile.count();
      if (existingProfileCount === 0) {
        const starterProfile: MosqueProfile = {
          ...createSyncMetadata(deviceId),
          name: 'Masjid Agung Al-Mubarok',
          address: 'Jl. Harmoni Utama No. 1, Indonesia',
          contactPhone: '+62 812-0000-0000',
          contactEmail: 'dkm@masjid-almubarok.id',
          bankAccountInfo: 'BSI 7000-0000-00 a.n. DKM Al-Mubarok',
          qrisInfo: 'QRIS Resmi DKM Al-Mubarok',
          logoBlobId: null,
        };
        await db.mosqueProfile.add(starterProfile);

        const seedLog: AuditLog = {
          ...createSyncMetadata(deviceId),
          entityType: 'system',
          entityId: starterProfile.id,
          action: 'seed',
          actorName: 'System',
          summary: 'Inisialisasi awal database lokal Mosque Peace (kantong dana, akun kas, profil masjid).',
        };
        await db.auditLogs.add(seedLog);
      }

      return sync;
    },
  );
}
