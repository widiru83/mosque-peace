import { useMemo, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarHeart, Plus, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { db } from '../db/database';
import {
  EVENT_CATEGORIES,
  ROUTINE_CATEGORIES,
  saveActivity,
  softDeleteActivity,
} from '../services/activityService';
import { computeActivityRealization } from '../services/financeService';
import { saveMediaFile, softDeleteMediaFile } from '../services/mediaService';
import type { ActivityStatus, ActivityType } from '../types/domain';
import { formatRupiah } from '../theme/tokens';
import { PageHeader } from '../components/layout/PageHeader';
import { RupiahInput } from '../components/common/RupiahInput';
import { MediaAttachmentPicker } from '../components/common/MediaAttachmentPicker';
import { MediaThumbnail } from '../components/common/MediaThumbnail';

export function ActivitiesPage() {
  const activities = useLiveQuery(() => db.activities.toArray(), [], []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], []);
  const activityMedia = useLiveQuery(
    () => db.mediaFiles.where('kind').equals('activity').toArray(),
    [],
    [],
  );

  const [activeTab, setActiveTab] = useState<ActivityType>('routine');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(ROUTINE_CATEGORIES[0]);
  const [budgetTarget, setBudgetTarget] = useState(0);
  const [status, setStatus] = useState<ActivityStatus>('ongoing');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const activeActivities = useMemo(
    () => activities.filter((a) => !a.deletedAt && a.type === activeTab),
    [activities, activeTab],
  );
  const activeMedia = useMemo(() => activityMedia.filter((m) => !m.deletedAt), [activityMedia]);

  function handleTabSwitch(tab: ActivityType) {
    setActiveTab(tab);
    setCategory(tab === 'routine' ? ROUTINE_CATEGORIES[0] : EVENT_CATEGORIES[0]);
    setError(null);
    setSuccess(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await saveActivity({
        type: activeTab,
        title,
        category,
        budgetTarget,
        status,
        startDate,
        endDate: endDate || null,
        description,
      });
      setTitle('');
      setBudgetTarget(0);
      setDescription('');
      setSuccess(`Kegiatan "${title}" berhasil disimpan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kegiatan.');
    }
  }

  const categoryOptions = activeTab === 'routine' ? ROUTINE_CATEGORIES : EVENT_CATEGORIES;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Program & Dakwah Masjid"
        title="Kegiatan Rutin & Event Khusus"
        description="Kelola program rutin masjid serta event khusus lengkap dengan target RAB, realisasi otomatis dari transaksi, persentase serapan, dan galeri dokumentasi."
      />

      {/* Tabs: Kegiatan Rutin vs Event Khusus */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => handleTabSwitch('routine')}
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'routine'
              ? 'bg-[#0F5C4C] text-white'
              : 'bg-[#F2EFE9] text-[#1C2421] border border-[#E3DDD0]'
          }`}
        >
          Kegiatan Rutin
        </button>
        <button
          type="button"
          onClick={() => handleTabSwitch('event')}
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'event'
              ? 'bg-[#0F5C4C] text-white'
              : 'bg-[#F2EFE9] text-[#1C2421] border border-[#E3DDD0]'
          }`}
        >
          Event Khusus &amp; RAB
        </button>
      </div>

      {/* Form Tambah Kegiatan */}
      <section className="rounded-2xl bg-white border border-[#E3DDD0] p-5 shadow-2xs space-y-4">
        <h3 className="text-sm font-semibold text-[#1C2421] flex items-center gap-2">
          <Plus className="h-4 w-4 text-[#7E5E22]" aria-hidden="true" />
          <span>Tambah {activeTab === 'routine' ? 'Kegiatan Rutin' : 'Event Khusus'}</span>
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="act-title" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Nama Kegiatan
              </label>
              <input
                id="act-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  activeTab === 'routine' ? 'Mis. Kajian Subuh Ahad' : 'Mis. Panitia Qurban 1448H'
                }
                required
                className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421]"
              />
            </div>

            <div>
              <label htmlFor="act-cat" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Kategori
              </label>
              <select
                id="act-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421]"
              >
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="act-rab" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Target RAB (Rp)
              </label>
              <RupiahInput id="act-rab" value={budgetTarget} onChange={setBudgetTarget} />
            </div>

            <div>
              <label htmlFor="act-status" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Status
              </label>
              <select
                id="act-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ActivityStatus)}
                className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421]"
              >
                <option value="planned">Direncanakan</option>
                <option value="ongoing">Berjalan</option>
                <option value="completed">Selesai</option>
                <option value="cancelled">Dibatalkan</option>
              </select>
            </div>

            <div>
              <label htmlFor="act-start" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Tanggal Mulai
              </label>
              <input
                id="act-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421]"
              />
            </div>

            <div>
              <label htmlFor="act-end" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Tanggal Selesai (Opsional)
              </label>
              <input
                id="act-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="act-desc" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
              Deskripsi / Catatan RAB
            </label>
            <input
              id="act-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Rincian singkat program atau kebutuhan anggaran..."
              className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421]"
            />
          </div>

          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 rounded-xl bg-[#0F5C4C]/10 border border-[#0F5C4C]/30 px-3.5 py-2.5 text-xs text-[#0F5C4C] font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{success}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-[#0F5C4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B493C] cursor-pointer"
            >
              Simpan Kegiatan
            </button>
          </div>
        </form>
      </section>

      {/* Daftar Kegiatan & Galeri Dokumentasi */}
      <section className="space-y-4">
        {activeActivities.length === 0 ? (
          <div className="rounded-2xl bg-[#F2EFE9] border border-[#E3DDD0] p-8 text-center text-sm text-[#53605B]">
            Belum ada data {activeTab === 'routine' ? 'Kegiatan Rutin' : 'Event Khusus'}.
          </div>
        ) : (
          activeActivities.map((act) => {
            const real = computeActivityRealization(act.id, act.budgetTarget, transactions);
            const docs = activeMedia.filter((m) => m.linkedEntityId === act.id);

            return (
              <article
                key={act.id}
                className="rounded-2xl bg-white border border-[#E3DDD0] p-5 shadow-2xs space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F2EFE9] border border-[#E3DDD0] px-2.5 py-0.5 text-[11px] font-semibold text-[#7E5E22]">
                        <CalendarHeart className="h-3 w-3" aria-hidden="true" />
                        {act.category}
                      </span>
                      <span className="rounded-full bg-[#0F5C4C]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0F5C4C]">
                        {act.status}
                      </span>
                      <span className="text-xs text-[#53605B]">{act.startDate}</span>
                    </div>
                    <h4 className="mt-1.5 text-base font-bold text-[#1C2421]">{act.title}</h4>
                    {act.description && (
                      <p className="mt-0.5 text-xs text-[#53605B]">{act.description}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void softDeleteActivity(act.id)}
                    aria-label={`Hapus ${act.title}`}
                    className="rounded-lg p-2 text-[#53605B] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Realisasi RAB */}
                <div className="rounded-xl bg-[#FAF8F3] border border-[#E3DDD0] p-3.5 space-y-2">
                  <div className="flex flex-wrap justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#1C2421] tabular-nums">
                      Serapan Anggaran: {real.absorptionPercent}%
                    </span>
                    <span className="text-[#53605B] tabular-nums">
                      Realisasi Belanja: <strong className="text-[#1C2421]">{formatRupiah(real.expenseTotal)}</strong> / Target RAB{' '}
                      <strong className="text-[#0F5C4C]">{formatRupiah(act.budgetTarget)}</strong>
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#E3DDD0] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0F5C4C]"
                      style={{ width: `${Math.min(100, real.absorptionPercent)}%` }}
                    />
                  </div>
                  {real.incomeTotal > 0 && (
                    <p className="text-[11px] text-[#0F5C4C] font-medium tabular-nums">
                      Pemasukan terkait kegiatan: {formatRupiah(real.incomeTotal)}
                    </p>
                  )}
                </div>

                {/* Dokumentasi Kegiatan (activity) */}
                <div className="rounded-xl bg-[#F2EFE9]/60 border border-[#E3DDD0] p-3.5 space-y-3">
                  <MediaAttachmentPicker
                    label={`Dokumentasi Kegiatan (${docs.length} foto)`}
                    helperText="Unggah foto dokumentasi kegiatan (activity). Maksimal 5 MB (JPG/PNG/WEBP)."
                    onFileAccepted={async (file) => {
                      await saveMediaFile({
                        kind: 'activity',
                        linkedEntityId: act.id,
                        file,
                        caption: act.title,
                      });
                    }}
                  />
                  {docs.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {docs.map((doc) => (
                        <MediaThumbnail
                          key={doc.id}
                          media={doc}
                          onRemove={(id) => void softDeleteMediaFile(id)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
