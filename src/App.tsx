import { useCallback, useEffect, useRef, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { checkCurrentDomainAccess } from './security/domainGuard';
import { DomainGuardScreen } from './security/DomainGuardScreen';
import { getPinConfig } from './security/pinLockService';
import { PinLockOverlay } from './components/security/PinLockOverlay';
import { SplashScreen } from './components/SplashScreen';
import { isSplashEnabled } from './config/splash';
import { ensureDatabaseSeeded } from './db/seed';
import { db } from './db/database';
import { AppShell } from './components/layout/AppShell';
import { HomePage } from './pages/HomePage';
import { FundsAccountsPage } from './pages/FundsAccountsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { ActivitiesPage } from './pages/ActivitiesPage';
import { SettingsPage } from './pages/SettingsPage';
import { ReportsPage } from './pages/ReportsPage';
import { GuidePage } from './pages/GuidePage';
import { BackupSyncPage } from './pages/BackupSyncPage';
import { PwaStatusBanner } from './components/pwa/PwaStatusBanner';
import type { SyncStatusType } from './sync/googleDriveSync';
import {
  AUTO_SYNC_DEBOUNCE_MS,
  AUTO_SYNC_INTERVAL_MS,
  runBackgroundGoogleDriveSync,
  subscribeLocalMutations,
} from './sync/autoSync';

interface AuthenticatedShellProps {
  onPreviewSplash: () => void;
}

function AuthenticatedShell({ onPreviewSplash }: AuthenticatedShellProps) {
  const profiles = useLiveQuery(() => db.mosqueProfile.toArray(), [], []);
  const syncMeta = useLiveQuery(() => db.syncState.get('local'), []);
  const activeProfile = profiles.find((p) => !p.deletedAt);
  const mosqueName = activeProfile?.name ?? 'Masjid Agung Al-Mubarok';

  const [syncStatus, setSyncStatus] = useState<SyncStatusType>('Lokal Saja');
  const [locked, setLocked] = useState(() => Boolean(getPinConfig()?.enabled));
  const syncProviderRef = useRef<string | undefined>(syncMeta?.provider);
  syncProviderRef.current = syncMeta?.provider;

  useEffect(() => {
    if (syncStatus === 'Sedang Menyinkronkan' || syncStatus === 'Konflik' || syncStatus === 'Perlu Sync') {
      return;
    }
    if (syncMeta?.provider === 'google_drive' && syncMeta.lastSyncedAt) {
      setSyncStatus('Tersinkron');
    } else {
      setSyncStatus('Lokal Saja');
    }
  }, [syncMeta?.provider, syncMeta?.lastSyncedAt, syncStatus]);

  // Auto-sync on every local create/update/delete (debounced) and every 15 minutes while open
  useEffect(() => {
    let debounceTimer: number | undefined;

    const unsubscribe = subscribeLocalMutations(() => {
      if (syncProviderRef.current !== 'google_drive') return;
      setSyncStatus((prev) => (prev === 'Sedang Menyinkronkan' ? prev : 'Perlu Sync'));
      if (debounceTimer !== undefined) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        void runBackgroundGoogleDriveSync(setSyncStatus);
      }, AUTO_SYNC_DEBOUNCE_MS);
    });

    const intervalId = window.setInterval(() => {
      if (syncProviderRef.current !== 'google_drive') return;
      void runBackgroundGoogleDriveSync(setSyncStatus);
    }, AUTO_SYNC_INTERVAL_MS);

    return () => {
      unsubscribe();
      if (debounceTimer !== undefined) {
        window.clearTimeout(debounceTimer);
      }
      window.clearInterval(intervalId);
    };
  }, []);

  // Idle auto-lock timer
  useEffect(() => {
    const cfg = getPinConfig();
    if (!cfg || !cfg.enabled || cfg.idleMinutes <= 0 || locked) return;

    let timerId = window.setTimeout(() => setLocked(true), cfg.idleMinutes * 60_000);
    const resetTimer = () => {
      window.clearTimeout(timerId);
      const latestCfg = getPinConfig();
      if (latestCfg?.enabled && latestCfg.idleMinutes > 0) {
        timerId = window.setTimeout(() => setLocked(true), latestCfg.idleMinutes * 60_000);
      }
    };

    window.addEventListener('pointerdown', resetTimer, { passive: true });
    window.addEventListener('keydown', resetTimer, { passive: true });
    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener('pointerdown', resetTimer);
      window.removeEventListener('keydown', resetTimer);
    };
  }, [locked]);

  if (locked) {
    return <PinLockOverlay mosqueName={mosqueName} onUnlocked={() => setLocked(false)} />;
  }

  return (
    <AppShell mosqueName={mosqueName} syncStatus={syncStatus}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/transaksi" element={<TransactionsPage />} />
        <Route path="/catat" element={<TransactionsPage quickRecordMode />} />
        <Route path="/kegiatan" element={<ActivitiesPage />} />
        <Route path="/laporan" element={<ReportsPage />} />
        <Route path="/dana" element={<FundsAccountsPage />} />
        <Route
          path="/backup"
          element={<BackupSyncPage syncStatus={syncStatus} onSyncStatusChange={setSyncStatus} />}
        />
        <Route path="/panduan" element={<GuidePage />} />
        <Route
          path="/pengaturan"
          element={<SettingsPage onPreviewSplash={onPreviewSplash} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export function App() {
  const domainCheck = checkCurrentDomainAccess();
  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [splashMosqueName, setSplashMosqueName] = useState<string | null>(null);
  const [showSplash, setShowSplash] = useState(
    () => domainCheck.allowed && isSplashEnabled(),
  );
  const [previewSplash, setPreviewSplash] = useState(false);

  useEffect(() => {
    if (!domainCheck.allowed) return;

    let active = true;
    async function init() {
      try {
        await ensureDatabaseSeeded();
        const profiles = await db.mosqueProfile.toArray();
        const firstActive = profiles.find((p) => !p.deletedAt);
        if (active) {
          setSplashMosqueName(firstActive?.name ?? null);
          setReady(true);
        }
      } catch (err) {
        if (active) {
          setInitError(err instanceof Error ? err.message : 'Gagal menginisialisasi IndexedDB.');
        }
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [domainCheck.allowed]);

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  // Layer 1: Domain Guard
  if (!domainCheck.allowed) {
    return <DomainGuardScreen result={domainCheck} />;
  }

  // Layer 2: Splash Screen (once per session when enabled)
  if (showSplash) {
    return (
      <SplashScreen
        dbReady={ready}
        mosqueName={splashMosqueName}
        onComplete={handleSplashComplete}
      />
    );
  }

  if (initError) {
    return (
      <main className="min-h-screen bg-[#F6F8FB] text-[#1E293B] flex items-center justify-center p-6">
        <div className="max-w-md rounded-xl bg-white border border-[#D5DCE4] p-6 text-center">
          <h1 className="text-lg font-bold text-[#1E293B]">Gagal Membuka Database Lokal</h1>
          <p className="mt-2 text-sm text-[#5B6B7C]">{initError}</p>
        </div>
      </main>
    );
  }

  if (!ready) {
    return (
      <main className="min-h-screen bg-[#F6F8FB] text-[#1E293B] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="mx-auto h-8 w-8 rounded-full border-2 border-[#1565C0] border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-[#5B6B7C]">Menyiapkan Mosque Peace...</p>
        </div>
      </main>
    );
  }

  // Layer 3 & 4: PIN Lock -> Main App
  return (
    <HashRouter>
      <AuthenticatedShell onPreviewSplash={() => setPreviewSplash(true)} />
      <PwaStatusBanner />
      {previewSplash && (
        <SplashScreen
          dbReady={true}
          mosqueName={splashMosqueName}
          isPreview
          onComplete={() => setPreviewSplash(false)}
        />
      )}
    </HashRouter>
  );
}

export default App;
