import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { SyncConflict } from '../../sync/mergeEngine';

interface ConflictResolutionModalProps {
  conflicts: SyncConflict[];
  onResolve: (choices: Record<string, 'local' | 'remote'>) => void;
  onCancel: () => void;
}

export function ConflictResolutionModal({
  conflicts,
  onResolve,
  onCancel,
}: ConflictResolutionModalProps) {
  const [choices, setChoices] = useState<Record<string, 'local' | 'remote'>>(() => {
    const init: Record<string, 'local' | 'remote'> = {};
    for (const c of conflicts) init[c.id] = 'local';
    return init;
  });

  if (conflicts.length === 0) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Resolusi Konflik Sinkronisasi"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E293B]/50 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-2xl rounded-xl border border-[#1976D2]/50 bg-[#F6F8FB] shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="bg-white border-b border-[#D5DCE4] px-5 py-4 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1E293B]">
              Konflik Sinkronisasi ({conflicts.length} data)
            </h2>
            <p className="text-xs text-[#5B6B7C]">
              Data berikut berubah di kedua perangkat sejak sinkronisasi terakhir. Pilih versi yang ingin dipertahankan.
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {conflicts.map((c) => {
            const selected = choices[c.id] ?? 'local';
            return (
              <div
                key={`${c.table}-${c.id}`}
                className="rounded-xl bg-white border border-[#D5DCE4] p-4 space-y-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1565C0] uppercase tracking-wide">
                    Tabel: {c.table}
                  </span>
                  <span className="font-mono text-[#5B6B7C]">{c.id.slice(0, 8)}...</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setChoices((prev) => ({ ...prev, [c.id]: 'local' }))}
                    className={`rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer ${
                      selected === 'local'
                        ? 'border-[#1565C0] bg-[#1565C0]/10'
                        : 'border-[#D5DCE4] bg-[#F6F8FB]'
                    }`}
                  >
                    <p className="font-bold text-[#1565C0]">Versi Perangkat Ini</p>
                    <p className="mt-1 text-[#5B6B7C]">
                      Diubah: {c.local.updatedAt.slice(0, 19).replace('T', ' ')}
                    </p>
                    <p className="text-[#5B6B7C]">
                      Rev #{c.local.revision}
                      {c.local.deletedAt ? ' • Dihapus (Tombstone)' : ''}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setChoices((prev) => ({ ...prev, [c.id]: 'remote' }))}
                    className={`rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer ${
                      selected === 'remote'
                        ? 'border-[#1565C0] bg-[#1565C0]/10'
                        : 'border-[#D5DCE4] bg-[#F6F8FB]'
                    }`}
                  >
                    <p className="font-bold text-[#1565C0]">Versi Google Drive</p>
                    <p className="mt-1 text-[#5B6B7C]">
                      Diubah: {c.remote.updatedAt.slice(0, 19).replace('T', ' ')}
                    </p>
                    <p className="text-[#5B6B7C]">
                      Rev #{c.remote.revision}
                      {c.remote.deletedAt ? ' • Dihapus (Tombstone)' : ''}
                    </p>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-white border-t border-[#D5DCE4] px-5 py-3.5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#D5DCE4] bg-[#F6F8FB] px-4 py-2 text-xs font-semibold text-[#1E293B] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onResolve(choices)}
            className="rounded-xl bg-[#1565C0] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D47A1] cursor-pointer"
          >
            Terapkan Pilihan &amp; Selesaikan Sync
          </button>
        </div>
      </div>
    </div>
  );
}
