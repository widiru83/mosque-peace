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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2421]/50 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#B68D40]/50 bg-[#FAF8F3] shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="bg-white border-b border-[#E3DDD0] px-5 py-4 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1C2421]">
              Konflik Sinkronisasi ({conflicts.length} data)
            </h2>
            <p className="text-xs text-[#53605B]">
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
                className="rounded-xl bg-white border border-[#E3DDD0] p-4 space-y-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#7E5E22] uppercase tracking-wide">
                    Tabel: {c.table}
                  </span>
                  <span className="font-mono text-[#53605B]">{c.id.slice(0, 8)}...</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setChoices((prev) => ({ ...prev, [c.id]: 'local' }))}
                    className={`rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer ${
                      selected === 'local'
                        ? 'border-[#0F5C4C] bg-[#0F5C4C]/10'
                        : 'border-[#E3DDD0] bg-[#FAF8F3]'
                    }`}
                  >
                    <p className="font-bold text-[#0F5C4C]">Versi Perangkat Ini</p>
                    <p className="mt-1 text-[#53605B]">
                      Diubah: {c.local.updatedAt.slice(0, 19).replace('T', ' ')}
                    </p>
                    <p className="text-[#53605B]">
                      Rev #{c.local.revision}
                      {c.local.deletedAt ? ' • Dihapus (Tombstone)' : ''}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setChoices((prev) => ({ ...prev, [c.id]: 'remote' }))}
                    className={`rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer ${
                      selected === 'remote'
                        ? 'border-[#0F5C4C] bg-[#0F5C4C]/10'
                        : 'border-[#E3DDD0] bg-[#FAF8F3]'
                    }`}
                  >
                    <p className="font-bold text-[#7E5E22]">Versi Google Drive</p>
                    <p className="mt-1 text-[#53605B]">
                      Diubah: {c.remote.updatedAt.slice(0, 19).replace('T', ' ')}
                    </p>
                    <p className="text-[#53605B]">
                      Rev #{c.remote.revision}
                      {c.remote.deletedAt ? ' • Dihapus (Tombstone)' : ''}
                    </p>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-white border-t border-[#E3DDD0] px-5 py-3.5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#E3DDD0] bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#1C2421] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onResolve(choices)}
            className="rounded-xl bg-[#0F5C4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B493C] cursor-pointer"
          >
            Terapkan Pilihan &amp; Selesaikan Sync
          </button>
        </div>
      </div>
    </div>
  );
}
