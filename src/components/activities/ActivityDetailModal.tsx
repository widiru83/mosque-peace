import { useNavigate } from 'react-router-dom';
import {
  X,
  Calendar,
  Clock,
  MapPin,
  User,
  Wallet,
  Download,
  MailPlus,
  PlusCircle,
} from 'lucide-react';
import type { Activity, MediaFile, Transaction } from '../../types/domain';
import { computeActivityRealization } from '../../services/financeService';
import { downloadActivityIcs } from '../../utils/calendarRecurrence';
import { formatActivityTimeLabel, formatIndonesianDateRange } from '../../utils/invitationText';
import { formatRupiah } from '../../theme/tokens';
import { MediaThumbnail } from '../common/MediaThumbnail';

interface ActivityDetailModalProps {
  activity: Activity | null;
  mosqueName: string;
  transactions: Transaction[];
  mediaFiles: MediaFile[];
  readOnly: boolean;
  onClose: () => void;
  onOpenInvitation: (activity: Activity) => void;
}

export function ActivityDetailModal({
  activity,
  mosqueName,
  transactions,
  mediaFiles,
  readOnly,
  onClose,
  onOpenInvitation,
}: ActivityDetailModalProps) {
  const navigate = useNavigate();
  if (!activity) return null;

  const real = computeActivityRealization(activity.id, activity.budgetTarget, transactions);
  const docs = mediaFiles.filter(
    (m) => !m.deletedAt && m.kind === 'activity' && m.linkedEntityId === activity.id,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detail Kegiatan ${activity.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl bg-white border border-[#D5DCE4] shadow-xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#F6F8FB] border-b border-[#D5DCE4] px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span
              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                activity.type === 'routine'
                  ? 'bg-[#0F5C4C]/12 text-[#0F5C4C]'
                  : 'bg-[#B68D40]/15 text-[#7E5E22]'
              }`}
            >
              {activity.type === 'routine' ? 'Kegiatan Rutin' : 'Event Khusus'} • {activity.category}
            </span>
            <h3 className="mt-1 text-base font-bold text-[#1E293B] truncate">{activity.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Detail Kegiatan"
            className="rounded-lg p-1.5 text-[#5B6B7C] hover:bg-[#ECEFF4] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-[#1E293B]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-[#F6F8FB] border border-[#D5DCE4] p-3.5">
            <div className="flex items-start gap-2">
              <Calendar className="h-4 w-4 text-[#1565C0] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Tanggal</p>
                <p className="text-[#5B6B7C]">
                  {formatIndonesianDateRange(activity.startDate, activity.endDate)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Clock className="h-4 w-4 text-[#1565C0] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Waktu</p>
                <p className="text-[#5B6B7C]">{formatActivityTimeLabel(activity)}</p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-[#1565C0] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Lokasi</p>
                <p className="text-[#5B6B7C]">{activity.location || mosqueName}</p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <User className="h-4 w-4 text-[#1565C0] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Penanggung Jawab</p>
                <p className="text-[#5B6B7C]">{activity.picName || 'Pengurus DKM'}</p>
              </div>
            </div>
          </div>

          {activity.description && (
            <p className="text-xs text-[#5B6B7C] leading-relaxed">{activity.description}</p>
          )}

          {/* RAB Progress */}
          <div className="rounded-xl border border-[#D5DCE4] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5 text-[#1565C0]" />
                Realisasi RAB ({real.absorptionPercent}%)
              </span>
              <span className="tabular-nums text-[#5B6B7C]">
                {formatRupiah(real.expenseTotal)} / {formatRupiah(activity.budgetTarget)}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#ECEFF4] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1565C0]"
                style={{ width: `${Math.min(100, real.absorptionPercent)}%` }}
              />
            </div>
          </div>

          {docs.length > 0 && (
            <div className="space-y-2">
              <p className="font-semibold">Dokumentasi Foto ({docs.length})</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {docs.map((doc) => (
                  <MediaThumbnail key={doc.id} media={doc} compact />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-[#F6F8FB] border-t border-[#D5DCE4] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadActivityIcs(activity, mosqueName)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5DCE4] bg-white px-3 py-2 text-xs font-semibold text-[#1E293B] hover:border-[#1565C0] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#1565C0]" />
              <span>Simpan (.ics)</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenInvitation(activity)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#B68D40]/60 bg-white px-3 py-2 text-xs font-semibold text-[#7E5E22] hover:bg-[#FAF8F3] cursor-pointer"
            >
              <MailPlus className="h-3.5 w-3.5" />
              <span>Buat Undangan</span>
            </button>
          </div>

          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/catat');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1565C0] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0D47A1] cursor-pointer"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Catat Transaksi</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
