import { useEffect, useState, type FormEvent } from 'react';
import { X, Ban } from 'lucide-react';
import { db } from '../../db/database';
import { softDeleteMediaFile } from '../../services/mediaService';
import type { MediaFile, Transaction } from '../../types/domain';
import { formatRupiah } from '../../theme/tokens';
import { MediaThumbnail } from '../common/MediaThumbnail';

interface TransactionDetailModalProps {
  transaction: Transaction | null;
  fundName: string;
  accountName: string;
  toAccountName?: string;
  activityName?: string;
  isMonthLocked: boolean;
  readOnly: boolean;
  onClose: () => void;
  onVoid: (txId: string, reason: string) => Promise<void>;
}

export function TransactionDetailModal({
  transaction,
  fundName,
  accountName,
  toAccountName,
  activityName,
  isMonthLocked,
  readOnly,
  onClose,
  onVoid,
}: TransactionDetailModalProps) {
  const [receipts, setReceipts] = useState<MediaFile[]>([]);
  const [showVoidForm, setShowVoidForm] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voidErr, setVoidErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Lazy-load receipt blobs ONLY when user opens detail modal
  useEffect(() => {
    if (!transaction) {
      setReceipts([]);
      return;
    }
    let active = true;
    setShowVoidForm(false);
    setVoidReason('');
    setVoidErr(null);

    async function loadReceipts() {
      if (!transaction) return;
      const rows = await db.mediaFiles
        .where('linkedEntityId')
        .equals(transaction.id)
        .toArray();
      if (active) {
        setReceipts(rows.filter((m) => !m.deletedAt && m.kind === 'receipt'));
      }
    }
    void loadReceipts();
    return () => {
      active = false;
    };
  }, [transaction]);

  if (!transaction) return null;

  const isVoid = transaction.status === 'void';

  async function handleConfirmVoid(e: FormEvent) {
    e.preventDefault();
    if (!transaction) return;
    setVoidErr(null);
    try {
      setBusy(true);
      await onVoid(transaction.id, voidReason);
      onClose();
    } catch (err) {
      setVoidErr(err instanceof Error ? err.message : 'Gagal membatalkan transaksi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detail Transaksi ${transaction.receiptNumber}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-white border border-[#D5DCE4] shadow-xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#F6F8FB] border-b border-[#D5DCE4] px-5 py-3.5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono text-[#5B6B7C]">{transaction.receiptNumber}</p>
            <h3 className="text-base font-bold text-[#1C2421]">{transaction.category}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#5B6B7C] hover:bg-[#ECEFF4] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-[#1C2421]">
          <div className="rounded-xl bg-[#FAF8F3] border border-[#D5DCE4] p-4 flex items-center justify-between">
            <span className="text-[#5B6B7C] font-semibold">Nominal</span>
            <span
              className={`text-xl font-bold tabular-nums ${
                isVoid
                  ? 'line-through text-[#5B6B7C]'
                  : transaction.type === 'income'
                    ? 'text-[#0F5C4C]'
                    : transaction.type === 'expense'
                      ? 'text-red-700'
                      : 'text-[#7E5E22]'
              }`}
            >
              {formatRupiah(transaction.amount)}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-[#5B6B7C]">Tanggal</dt>
              <dd className="font-semibold font-mono">{transaction.date}</dd>
            </div>
            <div>
              <dt className="text-[#5B6B7C]">Jenis</dt>
              <dd className="font-semibold capitalize">{transaction.type}</dd>
            </div>
            <div>
              <dt className="text-[#5B6B7C]">Kantong Dana</dt>
              <dd className="font-semibold">{fundName}</dd>
            </div>
            <div>
              <dt className="text-[#5B6B7C]">Akun Kas</dt>
              <dd className="font-semibold">
                {transaction.type === 'transfer'
                  ? `${accountName} → ${toAccountName ?? '-'}`
                  : accountName}
              </dd>
            </div>
            <div>
              <dt className="text-[#5B6B7C]">PIC</dt>
              <dd className="font-semibold">{transaction.picName}</dd>
            </div>
            {activityName && (
              <div>
                <dt className="text-[#5B6B7C]">Kegiatan</dt>
                <dd className="font-semibold">{activityName}</dd>
              </div>
            )}
          </dl>

          {transaction.notes && (
            <div className="rounded-lg bg-[#F6F8FB] border border-[#D5DCE4] p-3">
              <p className="font-semibold text-[#5B6B7C] mb-0.5">Catatan</p>
              <p>{transaction.notes}</p>
            </div>
          )}

          {isVoid && (
            <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-red-800">
              <p className="font-bold">Transaksi Dibatalkan (VOID)</p>
              {transaction.voidReason && <p className="mt-0.5">Alasan: {transaction.voidReason}</p>}
            </div>
          )}

          {receipts.length > 0 && (
            <div className="space-y-2">
              <p className="font-semibold">Lampiran Nota / Bukti ({receipts.length})</p>
              <div className="grid grid-cols-2 gap-2.5">
                {receipts.map((media) => (
                  <MediaThumbnail
                    key={media.id}
                    media={media}
                    onRemove={
                      readOnly || isMonthLocked
                        ? undefined
                        : async (id) => {
                            await softDeleteMediaFile(id, transaction.picName);
                            setReceipts((prev) => prev.filter((r) => r.id !== id));
                          }
                    }
                  />
                ))}
              </div>
            </div>
          )}

          {showVoidForm && !isVoid && !readOnly && !isMonthLocked && (
            <form onSubmit={handleConfirmVoid} className="rounded-xl bg-amber-50 border border-amber-300 p-3.5 space-y-2.5">
              <p className="font-bold text-amber-950">Konfirmasi Batalkan (Void)</p>
              <input
                type="text"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="Alasan pembatalan wajib diisi..."
                required
                className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs"
              />
              {voidErr && <p className="text-red-700 font-medium">{voidErr}</p>}
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowVoidForm(false)}
                  className="rounded-lg border border-[#D5DCE4] bg-white px-3 py-1.5 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-red-700 px-3 py-1.5 font-semibold text-white hover:bg-red-800 cursor-pointer"
                >
                  {busy ? 'Memproses...' : 'Ya, Void Transaksi'}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="bg-[#F6F8FB] border-t border-[#D5DCE4] px-5 py-3 flex justify-between items-center">
          {!isVoid && !readOnly && !isMonthLocked ? (
            <button
              type="button"
              onClick={() => setShowVoidForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
            >
              <Ban className="h-3.5 w-3.5" />
              <span>Batalkan (Void)</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#D5DCE4] bg-white px-4 py-1.5 text-xs font-semibold text-[#1C2421] cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
