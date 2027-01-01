import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Cloud,
  Download,
  Upload,
  HardDrive,
  Lock,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { db } from '../db/database';
import {
  activatePinLock,
  disablePinLock,
  generateRecoveryCode,
  getPinConfig,
  updatePinIdleMinutes,
} from '../security/pinLockService';
import {
  applyBackupImport,
  exportJsonBackup,
  exportZipBackup,
  getStorageHealth,
  inspectBackupFile,
  requestPersistentStorage,
  type ParsedBackup,
  type StorageHealthInfo,
} from '../services/backupService';
import {
  getGoogleClientId,
  requestGoogleDriveToken,
  saveCustomGoogleClientId,
  syncWithGoogleDrive,
  type SyncExecutionResult,
  type SyncStatusType,
} from '../sync/googleDriveSync';
import type { SyncConflict } from '../sync/mergeEngine';
import { PageHeader } from '../components/layout/PageHeader';
import { ConflictResolutionModal } from '../components/sync/ConflictResolutionModal';

interface BackupSyncPageProps {
  syncStatus: SyncStatusType;
  onSyncStatusChange: (status: SyncStatusType) => void;
}

export function BackupSyncPage({ syncStatus, onSyncStatusChange }: BackupSyncPageProps) {
  const syncMeta = useLiveQuery(() => db.syncState.get('local'), []);

  // Storage health
  const [health, setHealth] = useState<StorageHealthInfo | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [backupErr, setBackupErr] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  // Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [parsedImport, setParsedImport] = useState<ParsedBackup | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [replaceConfirmed, setReplaceConfirmed] = useState(false);

  // PIN Lock state
  const [pinConfig, setPinConfig] = useState(() => getPinConfig());
  const [newPin, setNewPin] = useState('');
  const [idleMinutes, setIdleMinutes] = useState(pinConfig?.idleMinutes ?? 5);
  const [pendingRecovery, setPendingRecovery] = useState<string | null>(null);
  const [recoverySavedConfirmed, setRecoverySavedConfirmed] = useState(false);
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const [pinErr, setPinErr] = useState<string | null>(null);

  // Google Drive Sync state
  const [clientIdInput, setClientIdInput] = useState(() => getGoogleClientId());
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pendingConflicts, setPendingConflicts] = useState<{
    conflicts: SyncConflict[];
    completeWithChoices: (
      choices: Record<string, 'local' | 'remote'>,
    ) => Promise<SyncExecutionResult>;
  } | null>(null);

  async function refreshHealth() {
    const info = await getStorageHealth();
    setHealth(info);
  }

  useEffect(() => {
    void refreshHealth();
  }, []);

  async function handleRequestPersist() {
    await requestPersistentStorage();
    await refreshHealth();
  }

  async function handleExport(kind: 'json' | 'zip') {
    setBackupErr(null);
    setBackupMsg(null);
    setBackupBusy(true);
    try {
      if (kind === 'json') {
        await exportJsonBackup();
        setBackupMsg('Backup JSON (data cepat) berhasil diunduh.');
      } else {
        await exportZipBackup();
        setBackupMsg('Backup ZIP lengkap (+ foto) berhasil diunduh.');
      }
      await refreshHealth();
    } catch (err) {
      setBackupErr(err instanceof Error ? err.message : 'Gagal mengekspor backup.');
    } finally {
      setBackupBusy(false);
    }
  }

  async function handlePickImportFile(e: ChangeEvent<HTMLInputElement>) {
    setBackupErr(null);
    setBackupMsg(null);
    setReplaceConfirmed(false);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = await inspectBackupFile(file);
      setParsedImport(parsed);
    } catch (err) {
      setBackupErr(err instanceof Error ? err.message : 'Gagal membaca file backup.');
    }
  }

  async function handleExecuteImport() {
    if (!parsedImport) return;
    if (importMode === 'replace' && !replaceConfirmed) {
      setBackupErr('Centang konfirmasi ganda terlebih dahulu untuk mode Ganti Total.');
      return;
    }
    setBackupBusy(true);
    setBackupErr(null);
    try {
      await applyBackupImport(parsedImport, importMode);
      setParsedImport(null);
      setReplaceConfirmed(false);
      setBackupMsg(
        importMode === 'merge'
          ? 'Data backup berhasil digabungkan (Merge).'
          : 'Database berhasil dipulihkan (Replace Total).',
      );
      await refreshHealth();
    } catch (err) {
      setBackupErr(err instanceof Error ? err.message : 'Gagal mengimpor backup.');
    } finally {
      setBackupBusy(false);
    }
  }

  function handlePreparePin(e: FormEvent) {
    e.preventDefault();
    setPinErr(null);
    setPinMsg(null);
    if (!/^\d{6}$/.test(newPin)) {
      setPinErr('PIN harus 6 digit angka.');
      return;
    }
    setPendingRecovery(generateRecoveryCode());
    setRecoverySavedConfirmed(false);
  }

  async function handleFinalizePin() {
    if (!pendingRecovery || !recoverySavedConfirmed) return;
    setPinErr(null);
    try {
      const cfg = await activatePinLock({
        pin: newPin,
        recoveryCode: pendingRecovery,
        idleMinutes,
      });
      setPinConfig(cfg);
      setNewPin('');
      setPendingRecovery(null);
      setRecoverySavedConfirmed(false);
      setPinMsg('PIN keamanan lokal berhasil diaktifkan.');
    } catch (err) {
      setPinErr(err instanceof Error ? err.message : 'Gagal mengaktifkan PIN.');
    }
  }

  async function handleSyncGoogleDrive() {
    setSyncError(null);
    setSyncMessage(null);
    saveCustomGoogleClientId(clientIdInput);
    onSyncStatusChange('Sedang Menyinkronkan');

    try {
      const token = await requestGoogleDriveToken();
      const result = await syncWithGoogleDrive(token);
      if (result.status === 'conflicts') {
        onSyncStatusChange('Konflik');
        setPendingConflicts({
          conflicts: result.conflicts,
          completeWithChoices: result.completeWithChoices,
        });
        return;
      }
      onSyncStatusChange('Tersinkron');
      setSyncMessage(
        `Sinkronisasi selesai (${result.pulledCount} data ditarik, ${result.pushedMediaCount} foto baru diunggah).`,
      );
    } catch (err) {
      onSyncStatusChange(syncMeta?.lastSyncedAt ? 'Perlu Sync' : 'Lokal Saja');
      setSyncError(err instanceof Error ? err.message : 'Sinkronisasi Google Drive gagal.');
    }
  }

  async function handleResolveConflicts(choices: Record<string, 'local' | 'remote'>) {
    if (!pendingConflicts) return;
    onSyncStatusChange('Sedang Menyinkronkan');
    try {
      const res = await pendingConflicts.completeWithChoices(choices);
      setPendingConflicts(null);
      if (res.status === 'synced') {
        onSyncStatusChange('Tersinkron');
        setSyncMessage(
          `Konflik diselesaikan. Sinkronisasi selesai (${res.pulledCount} data ditarik).`,
        );
      }
    } catch (err) {
      onSyncStatusChange('Konflik');
      setSyncError(err instanceof Error ? err.message : 'Gagal menerapkan resolusi konflik.');
    }
  }

  const usageMb =
    health?.usageBytes != null ? (health.usageBytes / (1024 * 1024)).toFixed(2) : '-';
  const quotaMb =
    health?.quotaBytes != null ? (health.quotaBytes / (1024 * 1024)).toFixed(0) : '-';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Ketahanan Data & Keamanan"
        title="Backup, Keamanan PIN & Sync Drive"
        description="Lindungi aplikasi dengan PIN lokal, cadangkan database & foto dalam JSON/ZIP atomik, atau sinkronkan antar perangkat via Google Drive."
      />

      {health?.needsBackupReminder && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
          <span>
            Pengingat halus: Anda belum melakukan backup lokal dalam 7 hari terakhir. Disarankan mengunduh Backup ZIP secara berkala.
          </span>
        </div>
      )}

      {/* 1. Storage Health & Backup Atomik */}
      <section className="rounded-xl bg-white border border-[#D5DCE4] p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-[#1E293B] flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-[#1565C0]" aria-hidden="true" />
            <span>Kesehatan Storage &amp; Backup Atomik</span>
          </h3>
          <button
            type="button"
            onClick={handleRequestPersist}
            className="rounded-xl border border-[#D5DCE4] bg-[#F6F8FB] px-3 py-1.5 text-xs font-semibold text-[#1565C0] hover:bg-[#ECEFF4] cursor-pointer"
          >
            {health?.persisted ? 'Storage Persisten Aktif ✓' : 'Aktifkan Persistent Storage'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-[#F6F8FB] border border-[#D5DCE4] p-3">
            <p className="text-[#5B6B7C]">Pemakaian Browser</p>
            <p className="mt-1 font-bold text-[#1E293B] tabular-nums">
              {usageMb} MB / {quotaMb} MB
            </p>
          </div>
          <div className="rounded-xl bg-[#F6F8FB] border border-[#D5DCE4] p-3">
            <p className="text-[#5B6B7C]">Mode Penyimpanan</p>
            <p className="mt-1 font-bold text-[#1565C0]">
              {health?.persisted ? 'Persisten (Aman)' : 'Standar Browser'}
            </p>
          </div>
          <div className="rounded-xl bg-[#F6F8FB] border border-[#D5DCE4] p-3">
            <p className="text-[#5B6B7C]">Backup Terakhir</p>
            <p className="mt-1 font-bold text-[#1E293B] tabular-nums">
              {health?.lastBackupAt ? health.lastBackupAt.slice(0, 10) : 'Belum pernah'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={backupBusy}
            onClick={() => void handleExport('json')}
            className="inline-flex items-center gap-2 rounded-xl border border-[#1976D2]/60 bg-[#F6F8FB] px-4 py-2.5 text-xs font-semibold text-[#1565C0] hover:bg-[#ECEFF4] disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-4 w-4 text-[#1565C0]" aria-hidden="true" />
            <span>Export JSON (Data Cepat)</span>
          </button>

          <button
            type="button"
            disabled={backupBusy}
            onClick={() => void handleExport('zip')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1565C0] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0D47A1] disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export ZIP (Backup Lengkap + Foto)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.zip,application/json,application/zip"
            onChange={handlePickImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#D5DCE4] bg-white px-4 py-2.5 text-xs font-semibold text-[#1E293B] hover:bg-[#ECEFF4] cursor-pointer"
          >
            <Upload className="h-4 w-4 text-[#1565C0]" aria-hidden="true" />
            <span>Import JSON / ZIP</span>
          </button>
        </div>

        {parsedImport && (
          <div className="rounded-xl bg-[#ECEFF4] border border-[#1976D2]/50 p-4 space-y-3">
            <h4 className="text-xs font-bold text-[#1E293B]">
              Preview File Backup ({parsedImport.kind.toUpperCase()} • Schema v{parsedImport.summary.schemaVersion})
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-[#5B6B7C] tabular-nums">
              <span>Transaksi: {parsedImport.summary.transactionsCount}</span>
              <span>Kegiatan: {parsedImport.summary.activitiesCount}</span>
              <span>Pengurus: {parsedImport.summary.membersCount}</span>
              <span>Foto: {parsedImport.summary.mediaCount}</span>
            </div>

            <div className="flex flex-wrap gap-3 text-xs">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                />
                <span className="font-semibold text-[#1565C0]">Gabung / Merge (UUID &amp; updatedAt)</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                />
                <span className="font-semibold text-red-700">Ganti Total (Replace)</span>
              </label>
            </div>

            {importMode === 'replace' && (
              <label className="flex items-center gap-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={replaceConfirmed}
                  onChange={(e) => setReplaceConfirmed(e.target.checked)}
                />
                <span>
                  Saya paham seluruh data lokal saat ini akan dihapus dan diganti dengan isi file backup ini.
                </span>
              </label>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={backupBusy}
                onClick={handleExecuteImport}
                className="rounded-xl bg-[#1565C0] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Jalankan Import
              </button>
              <button
                type="button"
                onClick={() => setParsedImport(null)}
                className="rounded-xl bg-white border border-[#D5DCE4] px-4 py-2 text-xs font-semibold text-[#1E293B] cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {backupErr && (
          <div role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{backupErr}</span>
          </div>
        )}

        {backupMsg && (
          <div className="flex items-center gap-2 rounded-xl bg-[#1565C0]/10 border border-[#1565C0]/30 px-3.5 py-2.5 text-xs text-[#1565C0] font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{backupMsg}</span>
          </div>
        )}
      </section>

      {/* 2. Zero-Server Google Drive Sync */}
      <section className="rounded-xl bg-white border border-[#D5DCE4] p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#1E293B] flex items-center gap-2">
            <Cloud className="h-4 w-4 text-[#1565C0]" aria-hidden="true" />
            <span>Zero-Server Google Drive Sync (MosquePeace_Sync)</span>
          </h3>
          <span className="rounded-full bg-[#ECEFF4] border border-[#D5DCE4] px-3 py-1 text-xs font-semibold text-[#1565C0]">
            Status: {syncStatus}
          </span>
        </div>

        <p className="text-xs text-[#5B6B7C] leading-relaxed">
          Sinkronisasi langsung dari perangkat ke folder <code>MosquePeace_Sync</code> di Google Drive
          Anda menggunakan scope minimal <code>drive.file</code>. Cukup klik <strong>Sinkronkan Sekarang</strong> untuk menghubungkan akun Google Anda.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={syncStatus === 'Sedang Menyinkronkan'}
            onClick={handleSyncGoogleDrive}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1565C0] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0D47A1] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 ${syncStatus === 'Sedang Menyinkronkan' ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Sinkronkan Sekarang</span>
          </button>
        </div>

        <details className="text-xs text-[#5B6B7C]">
          <summary className="cursor-pointer font-medium hover:text-[#1E293B]">
            Pengaturan Lanjutan (Opsional: Custom OAuth Client ID)
          </summary>
          <div className="mt-2.5">
            <label htmlFor="gdrive-cid" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              Custom Google OAuth Client ID (Kosongkan untuk memakai Client ID resmi Widiru Studio)
            </label>
            <input
              id="gdrive-cid"
              type="text"
              value={clientIdInput}
              onChange={(e) => setClientIdInput(e.target.value)}
              placeholder="Otomatis menggunakan Client ID resmi Widiru Studio"
              className="w-full rounded-xl border border-[#D5DCE4] px-3.5 py-2 text-xs font-mono"
            />
          </div>
        </details>

        {syncMeta?.lastSyncedAt && (
          <p className="text-[11px] text-[#5B6B7C]">
            Terakhir tersinkron: {syncMeta.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC
          </p>
        )}

        {syncError && (
          <div role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{syncError}</span>
          </div>
        )}

        {syncMessage && (
          <div className="flex items-center gap-2 rounded-xl bg-[#1565C0]/10 border border-[#1565C0]/30 px-3.5 py-2.5 text-xs text-[#1565C0] font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{syncMessage}</span>
          </div>
        )}
      </section>

      {/* 3. Keamanan Lokal (PIN 6 Digit + Recovery Code) */}
      <section className="rounded-xl bg-[#ECEFF4] border border-[#D5DCE4] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#1E293B] flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#1565C0]" aria-hidden="true" />
            <span>Keamanan Lokal (PIN 6 Digit Opsional)</span>
          </h3>
          <span className="text-xs font-semibold text-[#1565C0]">
            {pinConfig ? 'PIN Aktif' : 'PIN Nonaktif'}
          </span>
        </div>

        {pinConfig ? (
          <div className="rounded-xl bg-white border border-[#D5DCE4] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs">
              <ShieldCheck className="h-5 w-5 text-[#1565C0]" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#1E293B]">PIN 6 Digit sedang melindungi perangkat ini</p>
                <p className="text-[#5B6B7C]">
                  Auto-lock idle:{' '}
                  <select
                    value={idleMinutes}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setIdleMinutes(val);
                      updatePinIdleMinutes(val);
                    }}
                    className="ml-1 rounded border border-[#D5DCE4] px-2 py-0.5 text-xs"
                  >
                    <option value={0}>Mati</option>
                    <option value={3}>3 menit</option>
                    <option value={5}>5 menit</option>
                    <option value={15}>15 menit</option>
                  </select>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                disablePinLock();
                setPinConfig(null);
                setPinMsg('PIN keamanan lokal dinonaktifkan.');
              }}
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
            >
              Matikan PIN
            </button>
          </div>
        ) : (
          <form onSubmit={handlePreparePin} className="rounded-xl bg-white border border-[#D5DCE4] p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label htmlFor="new-pin" className="block text-xs font-semibold text-[#1E293B] mb-1">
                  PIN Baru (6 Digit)
                </label>
                <input
                  id="new-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6 digit angka"
                  className="w-full rounded-xl border border-[#D5DCE4] px-3 py-2 text-sm tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="idle-min" className="block text-xs font-semibold text-[#1E293B] mb-1">
                  Auto-Lock Saat Idle
                </label>
                <select
                  id="idle-min"
                  value={idleMinutes}
                  onChange={(e) => setIdleMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#D5DCE4] px-3 py-2 text-sm"
                >
                  <option value={0}>Mati</option>
                  <option value={3}>3 menit</option>
                  <option value={5}>5 menit</option>
                  <option value={15}>15 menit</option>
                </select>
              </div>

              <button
                type="submit"
                className="rounded-xl bg-[#1565C0] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0D47A1] cursor-pointer"
              >
                Buat PIN &amp; Recovery Code
              </button>
            </div>
          </form>
        )}

        {pendingRecovery && (
          <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 space-y-3">
            <p className="text-xs font-bold text-amber-900">
              Simpan Recovery Code Sekali Pakai Ini!
            </p>
            <p className="rounded-lg bg-white border border-amber-300 px-4 py-2.5 text-center font-mono text-base font-bold tracking-wider text-[#1E293B]">
              {pendingRecovery}
            </p>
            <label className="flex items-center gap-2 text-xs text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={recoverySavedConfirmed}
                onChange={(e) => setRecoverySavedConfirmed(e.target.checked)}
              />
              <span>Saya sudah mencatat &amp; menyimpan Recovery Code ini di tempat yang aman.</span>
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!recoverySavedConfirmed}
                onClick={handleFinalizePin}
                className="rounded-xl bg-[#1565C0] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
              >
                Aktifkan PIN Sekarang
              </button>
              <button
                type="button"
                onClick={() => setPendingRecovery(null)}
                className="rounded-xl bg-white border border-[#D5DCE4] px-4 py-2 text-xs font-semibold text-[#1E293B] cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {pinErr && <p className="text-xs text-red-700 font-medium">{pinErr}</p>}
        {pinMsg && <p className="text-xs text-[#1565C0] font-medium">{pinMsg}</p>}
      </section>

      {pendingConflicts && (
        <ConflictResolutionModal
          conflicts={pendingConflicts.conflicts}
          onResolve={(choices) => void handleResolveConflicts(choices)}
          onCancel={() => {
            setPendingConflicts(null);
            onSyncStatusChange('Konflik');
          }}
        />
      )}
    </div>
  );
}
