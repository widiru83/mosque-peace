import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarHeart,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  List,
  CalendarDays,
  Clock,
  MapPin,
  MailPlus,
  Repeat,
} from 'lucide-react';
import { db } from '../db/database';
import {
  EVENT_CATEGORIES,
  ROUTINE_CATEGORIES,
  saveActivity,
  softDeleteActivity,
} from '../services/activityService';
import { computeActivityRealization } from '../services/financeService';
import { saveMediaFile, softDeleteMediaFile } from '../services/mediaService';
import { isReadOnlyMode } from '../security/readOnlyMode';
import type {
  Activity,
  ActivityStatus,
  ActivityType,
  RecurrenceFrequency,
} from '../types/domain';
import { formatRupiah } from '../theme/tokens';
import { formatActivityTimeLabel } from '../utils/invitationText';
import { PageHeader } from '../components/layout/PageHeader';
import { RupiahInput } from '../components/common/RupiahInput';
import { MediaAttachmentPicker } from '../components/common/MediaAttachmentPicker';
import { MediaThumbnail } from '../components/common/MediaThumbnail';
import { ActivityCalendar } from '../components/activities/ActivityCalendar';
import { ActivityDetailModal } from '../components/activities/ActivityDetailModal';
import { ActivityInvitationModal } from '../components/activities/ActivityInvitationModal';

const WEEKDAY_CHOICES = [
  { day: 1, label: 'Sen' },
  { day: 2, label: 'Sel' },
  { day: 3, label: 'Rab' },
  { day: 4, label: 'Kam' },
  { day: 5, label: 'Jum' },
  { day: 6, label: 'Sab' },
  { day: 0, label: 'Ahd' },
] as const;

export function ActivitiesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const formRef = useRef<HTMLElement | null>(null);

  const activities = useLiveQuery(() => db.activities.toArray(), [], []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], []);
  const profiles = useLiveQuery(() => db.mosqueProfile.toArray(), [], []);
  const members = useLiveQuery(() => db.committeeMembers.toArray(), [], []);
  const mediaFiles = useLiveQuery(() => db.mediaFiles.toArray(), [], []);

  const profile = useMemo(() => profiles.find((p) => !p.deletedAt), [profiles]);
  const mosqueName = profile?.name ?? 'Masjid';
  const logoMedia = useMemo(
    () => mediaFiles.find((m) => !m.deletedAt && m.kind === 'logo'),
    [mediaFiles],
  );
  const activeMedia = useMemo(
    () => mediaFiles.filter((m) => !m.deletedAt && m.kind === 'activity'),
    [mediaFiles],
  );

  // View & Filter state
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [typeFilter, setTypeFilter] = useState<'all' | ActivityType>('all');
  const [readOnly, setReadOnly] = useState(() => isReadOnlyMode());

  // Modals
  const [detailActivity, setDetailActivity] = useState<Activity | null>(null);
  const [invitationActivity, setInvitationActivity] = useState<Activity | null>(null);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [formType, setFormType] = useState<ActivityType>('routine');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(ROUTINE_CATEGORIES[0]);
  const [budgetTarget, setBudgetTarget] = useState(0);
  const [status, setStatus] = useState<ActivityStatus>('ongoing');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [isAllDay, setIsAllDay] = useState(false);
  const [startTime, setStartTime] = useState('05:00');
  const [endTime, setEndTime] = useState('06:30');
  const [location, setLocation] = useState('');
  const [picName, setPicName] = useState('');
  const [recFreq, setRecFreq] = useState<RecurrenceFrequency>('none');
  const [recDays, setRecDays] = useState<number[]>([0]); // default Ahad
  const [recUntil, setRecUntil] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const syncReadOnly = () => setReadOnly(isReadOnlyMode());
    window.addEventListener('mp-readonly-changed', syncReadOnly);
    return () => window.removeEventListener('mp-readonly-changed', syncReadOnly);
  }, []);

  // Open detail modal automatically if navigated from Spotlight ?activityId=...
  useEffect(() => {
    const targetId = searchParams.get('activityId');
    if (!targetId || activities.length === 0) return;
    const found = activities.find((a) => !a.deletedAt && a.id === targetId);
    if (found) {
      setDetailActivity(found);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, activities, setSearchParams]);

  const filteredActivities = useMemo(() => {
    return activities.filter((a) => {
      if (a.deletedAt) return false;
      if (typeFilter === 'all') return true;
      return a.type === typeFilter;
    });
  }, [activities, typeFilter]);

  function handleFormTypeChange(t: ActivityType) {
    setFormType(t);
    setCategory(t === 'routine' ? ROUTINE_CATEGORIES[0] : EVENT_CATEGORIES[0]);
    if (t === 'event') setRecFreq('none');
  }

  function handleOpenFormWithDate(isoDate: string) {
    if (readOnly) return;
    setStartDate(isoDate);
    setShowForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  }

  function toggleRecDay(day: number) {
    setRecDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (readOnly) return;
    setError(null);
    setSuccess(null);
    try {
      await saveActivity({
        type: formType,
        title,
        category,
        budgetTarget,
        status,
        startDate,
        endDate: endDate || null,
        isAllDay,
        startTime: isAllDay ? undefined : startTime,
        endTime: isAllDay ? undefined : endTime,
        location,
        picName,
        recurrence:
          formType === 'routine' && recFreq !== 'none'
            ? {
                frequency: recFreq,
                daysOfWeek: recFreq === 'weekly' ? recDays : undefined,
                dayOfMonth:
                  recFreq === 'monthly' ? Number(startDate.slice(8, 10)) || 1 : undefined,
                untilDate: recUntil || undefined,
              }
            : { frequency: 'none' },
        description,
      });
      setTitle('');
      setBudgetTarget(0);
      setLocation('');
      setPicName('');
      setDescription('');
      setSuccess(`Kegiatan "${title}" berhasil disimpan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kegiatan.');
    }
  }

  const categoryOptions = formType === 'routine' ? ROUTINE_CATEGORIES : EVENT_CATEGORIES;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Program & Dakwah Masjid"
        title="Kegiatan, Kalender & Undangan"
        description="Kelola Kegiatan Rutin dan Event Khusus dalam tampilan Daftar maupun Kalender interaktif, pantau serapan RAB, dan buat undangan resmi WhatsApp & PDF."
      />

      {/* Top Controls: View Switcher + Filter + Add Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* View Switcher */}
          <div className="inline-flex rounded-lg border border-[#D5DCE4] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === 'list' ? 'bg-[#1565C0] text-white' : 'text-[#5B6B7C] hover:text-[#1E293B]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>Daftar</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === 'calendar' ? 'bg-[#1565C0] text-white' : 'text-[#5B6B7C] hover:text-[#1E293B]'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              <span>Kalender</span>
            </button>
          </div>

          {/* Type Filter */}
          <div className="inline-flex rounded-lg border border-[#D5DCE4] bg-white p-0.5 text-xs">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'routine', label: 'Kegiatan Rutin' },
                { id: 'event', label: 'Event Khusus' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTypeFilter(f.id)}
                className={`rounded-md px-2.5 py-1.5 font-semibold cursor-pointer ${
                  typeFilter === f.id
                    ? 'bg-[#ECEFF4] text-[#1565C0]'
                    : 'text-[#5B6B7C] hover:text-[#1E293B]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1565C0] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0D47A1] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{showForm ? 'Tutup Form' : 'Tambah Kegiatan'}</span>
          </button>
        )}
      </div>

      {/* Form Tambah Kegiatan */}
      {showForm && !readOnly && (
        <section
          ref={formRef}
          className="rounded-xl bg-white border border-[#D5DCE4] p-5 shadow-2xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#1565C0]" aria-hidden="true" />
              <span>Tambah Kegiatan Baru</span>
            </h3>
            <div className="inline-flex rounded-lg border border-[#D5DCE4] bg-[#F6F8FB] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => handleFormTypeChange('routine')}
                className={`rounded-md px-3 py-1 font-semibold cursor-pointer ${
                  formType === 'routine' ? 'bg-white text-[#0F5C4C] shadow-2xs' : 'text-[#5B6B7C]'
                }`}
              >
                Kegiatan Rutin
              </button>
              <button
                type="button"
                onClick={() => handleFormTypeChange('event')}
                className={`rounded-md px-3 py-1 font-semibold cursor-pointer ${
                  formType === 'event' ? 'bg-white text-[#7E5E22] shadow-2xs' : 'text-[#5B6B7C]'
                }`}
              >
                Event Khusus
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="act-title" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  Nama Kegiatan
                </label>
                <input
                  id="act-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    formType === 'routine' ? 'Mis. Kajian Subuh Ahad' : 'Mis. Panitia Qurban 1448H'
                  }
                  required
                  className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1E293B]"
                />
              </div>

              <div>
                <label htmlFor="act-cat" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  Kategori
                </label>
                <select
                  id="act-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1E293B]"
                >
                  {categoryOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="act-rab" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  Target RAB (Rp)
                </label>
                <RupiahInput id="act-rab" value={budgetTarget} onChange={setBudgetTarget} />
              </div>

              <div>
                <label htmlFor="act-start" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  Tanggal Mulai
                </label>
                <input
                  id="act-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1E293B]"
                />
              </div>

              <div>
                <label htmlFor="act-end" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  Tanggal Selesai (Opsional)
                </label>
                <input
                  id="act-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1E293B]"
                />
              </div>

              <div>
                <label htmlFor="act-status" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  Status
                </label>
                <select
                  id="act-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ActivityStatus)}
                  className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1E293B]"
                >
                  <option value="planned">Direncanakan</option>
                  <option value="ongoing">Berjalan</option>
                  <option value="completed">Selesai</option>
                  <option value="cancelled">Dibatalkan</option>
                </select>
              </div>

              <div>
                <label htmlFor="act-loc" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  Lokasi (Opsional)
                </label>
                <input
                  id="act-loc"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Mis. Ruang Utama Masjid"
                  className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1E293B]"
                />
              </div>

              <div>
                <label htmlFor="act-pic" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  Pemateri / PJ (Opsional)
                </label>
                <input
                  id="act-pic"
                  type="text"
                  value={picName}
                  onChange={(e) => setPicName(e.target.value)}
                  placeholder="Mis. Ust. Ahmad / Seksi Dakwah"
                  className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1E293B]"
                />
              </div>

              {/* Jam & All-Day */}
              <div className="space-y-1.5">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E293B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAllDay}
                    onChange={(e) => setIsAllDay(e.target.checked)}
                  />
                  <span>Sepanjang Hari (All-Day)</span>
                </label>
                {!isAllDay && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="rounded-lg border border-[#D5DCE4] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="rounded-lg border border-[#D5DCE4] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Pengulangan untuk Kegiatan Rutin */}
            {formType === 'routine' && (
              <div className="rounded-xl bg-[#F6F8FB] border border-[#D5DCE4] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  <label htmlFor="act-rec" className="text-xs font-semibold text-[#1E293B] flex items-center gap-1.5">
                    <Repeat className="h-3.5 w-3.5 text-[#0F5C4C]" />
                    <span>Pengulangan Jadwal:</span>
                  </label>
                  <select
                    id="act-rec"
                    value={recFreq}
                    onChange={(e) => setRecFreq(e.target.value as RecurrenceFrequency)}
                    className="rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="none">Tidak Berulang</option>
                    <option value="daily">Setiap Hari</option>
                    <option value="weekly">Setiap Pekan</option>
                    <option value="monthly">Setiap Bulan</option>
                  </select>
                  {recFreq !== 'none' && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-[#5B6B7C]">Sampai:</span>
                      <input
                        type="date"
                        value={recUntil}
                        onChange={(e) => setRecUntil(e.target.value)}
                        className="rounded-lg border border-[#D5DCE4] bg-white px-2 py-1 text-xs"
                      />
                    </div>
                  )}
                </div>

                {recFreq === 'weekly' && (
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAY_CHOICES.map((w) => {
                      const active = recDays.includes(w.day);
                      return (
                        <button
                          key={w.day}
                          type="button"
                          onClick={() => toggleRecDay(w.day)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold border cursor-pointer ${
                            active
                              ? 'bg-[#0F5C4C] text-white border-[#0F5C4C]'
                              : 'bg-white text-[#5B6B7C] border-[#D5DCE4]'
                          }`}
                        >
                          {w.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div>
              <label htmlFor="act-desc" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                Deskripsi / Agenda / Catatan RAB
              </label>
              <input
                id="act-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Rincian singkat program, konsumsi, atau catatan undangan..."
                className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1E293B]"
              />
            </div>

            {error && (
              <div role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="flex items-center gap-2 rounded-xl bg-[#1565C0]/10 border border-[#1565C0]/30 px-3.5 py-2.5 text-xs text-[#1565C0] font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{success}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-xl bg-[#1565C0] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0D47A1] cursor-pointer"
              >
                Simpan Kegiatan
              </button>
            </div>
          </form>
        </section>
      )}

      {/* VIEW: CALENDAR vs LIST */}
      {viewMode === 'calendar' ? (
        <ActivityCalendar
          activities={filteredActivities}
          readOnly={readOnly}
          onSelectActivity={(act) => setDetailActivity(act)}
          onSelectEmptyDate={handleOpenFormWithDate}
        />
      ) : (
        <section className="space-y-4">
          {filteredActivities.length === 0 ? (
            <div className="rounded-xl bg-[#F6F8FB] border border-[#D5DCE4] p-8 text-center text-sm text-[#5B6B7C]">
              Belum ada data kegiatan pada filter ini.
            </div>
          ) : (
            filteredActivities.map((act) => {
              const real = computeActivityRealization(act.id, act.budgetTarget, transactions);
              const docs = activeMedia.filter((m) => m.linkedEntityId === act.id);

              return (
                <article
                  key={act.id}
                  className="rounded-xl bg-white border border-[#D5DCE4] p-5 shadow-2xs space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            act.type === 'routine'
                              ? 'bg-[#0F5C4C]/12 text-[#0F5C4C]'
                              : 'bg-[#B68D40]/15 text-[#7E5E22]'
                          }`}
                        >
                          <CalendarHeart className="h-3 w-3" aria-hidden="true" />
                          {act.type === 'routine' ? 'Rutin' : 'Event'} • {act.category}
                        </span>
                        <span className="rounded-full bg-[#ECEFF4] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E293B]">
                          {act.status}
                        </span>
                        <span className="text-xs text-[#5B6B7C] tabular-nums">
                          {act.startDate}
                          {act.endDate ? ` s.d. ${act.endDate}` : ''}
                        </span>
                      </div>
                      <h4 className="mt-1.5 text-base font-bold text-[#1E293B]">{act.title}</h4>
                      <div className="mt-1 flex flex-wrap gap-3 text-xs text-[#5B6B7C]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-[#1565C0]" />
                          {formatActivityTimeLabel(act)}
                        </span>
                        {act.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-[#1565C0]" />
                            {act.location}
                          </span>
                        )}
                      </div>
                      {act.description && (
                        <p className="mt-1 text-xs text-[#5B6B7C]">{act.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInvitationActivity(act)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#B68D40]/60 bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#7E5E22] hover:bg-[#F2EFE9] cursor-pointer"
                      >
                        <MailPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Buat Undangan</span>
                      </button>

                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => void softDeleteActivity(act.id)}
                          aria-label={`Hapus ${act.title}`}
                          className="rounded-lg p-2 text-[#5B6B7C] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Realisasi RAB */}
                  <div className="rounded-xl bg-[#F6F8FB] border border-[#D5DCE4] p-3.5 space-y-2">
                    <div className="flex flex-wrap justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#1E293B] tabular-nums">
                        Serapan Anggaran: {real.absorptionPercent}%
                      </span>
                      <span className="text-[#5B6B7C] tabular-nums">
                        Realisasi Belanja: <strong className="text-[#1E293B]">{formatRupiah(real.expenseTotal)}</strong> / Target RAB{' '}
                        <strong className="text-[#1565C0]">{formatRupiah(act.budgetTarget)}</strong>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#D5DCE4] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1565C0]"
                        style={{ width: `${Math.min(100, real.absorptionPercent)}%` }}
                      />
                    </div>
                  </div>

                  {/* Dokumentasi Kegiatan */}
                  <div className="rounded-xl bg-[#ECEFF4]/60 border border-[#D5DCE4] p-3.5 space-y-3">
                    <MediaAttachmentPicker
                      label={`Dokumentasi Kegiatan (${docs.length} foto)`}
                      helperText="Unggah foto dokumentasi kegiatan (activity). Maksimal 5 MB (JPG/PNG/WEBP)."
                      disabled={readOnly}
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
                            onRemove={readOnly ? undefined : (id) => void softDeleteMediaFile(id)}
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
      )}

      {/* Modals */}
      <ActivityDetailModal
        activity={detailActivity}
        mosqueName={mosqueName}
        transactions={transactions}
        mediaFiles={mediaFiles}
        readOnly={readOnly}
        onClose={() => setDetailActivity(null)}
        onOpenInvitation={(act) => {
          setDetailActivity(null);
          setInvitationActivity(act);
        }}
      />

      <ActivityInvitationModal
        activity={invitationActivity}
        profile={profile}
        logoMedia={logoMedia}
        members={members}
        onClose={() => setInvitationActivity(null)}
      />
    </div>
  );
}
