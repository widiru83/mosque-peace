import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X, Clock, MapPin } from 'lucide-react';
import type { Activity } from '../../types/domain';
import {
  addDaysIso,
  getMonthGridRange,
  getWeekStartMonday,
  parseIsoDate,
  projectActivitiesToRange,
  toIsoDate,
  type CalendarOccurrence,
} from '../../utils/calendarRecurrence';

export type CalendarViewMode = 'month' | 'week' | 'day';

export function checkSupportsMonthView(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return (
    window.matchMedia('(min-width: 1280px)').matches ||
    window.matchMedia('(min-width: 1024px) and (orientation: landscape)').matches
  );
}

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Ahd'] as const;
const ID_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agt',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;
const ID_MONTHS_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;
const HOURS_GRID = Array.from({ length: 19 }, (_, idx) => idx + 4); // 04:00 - 22:00

interface ActivityCalendarProps {
  activities: Activity[];
  readOnly: boolean;
  onSelectActivity: (activity: Activity) => void;
  onSelectEmptyDate: (isoDate: string) => void;
}

export function ActivityCalendar({
  activities,
  readOnly,
  onSelectActivity,
  onSelectEmptyDate,
}: ActivityCalendarProps) {
  const todayIso = toIsoDate(new Date());
  const [supportsMonth, setSupportsMonth] = useState(() => checkSupportsMonthView());
  const [viewMode, setViewMode] = useState<CalendarViewMode>(() =>
    checkSupportsMonthView() ? 'month' : 'week',
  );
  const [anchorDate, setAnchorDate] = useState(todayIso);
  const [mobileSelectedDay, setMobileSelectedDay] = useState(todayIso);
  const [popoverDay, setPopoverDay] = useState<string | null>(null);

  // Dynamic matchMedia + resize/orientation auto-downgrade listener
  useEffect(() => {
    const mqDesktop = window.matchMedia('(min-width: 1280px)');
    const mqTabletLand = window.matchMedia('(min-width: 1024px) and (orientation: landscape)');

    const syncViewport = () => {
      const nextSupportsMonth = mqDesktop.matches || mqTabletLand.matches;
      setSupportsMonth(nextSupportsMonth);
      if (!nextSupportsMonth) {
        setViewMode((prev) => (prev === 'month' ? 'week' : prev));
      }
    };

    syncViewport();
    mqDesktop.addEventListener('change', syncViewport);
    mqTabletLand.addEventListener('change', syncViewport);
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);

    return () => {
      mqDesktop.removeEventListener('change', syncViewport);
      mqTabletLand.removeEventListener('change', syncViewport);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
    };
  }, []);

  const anchorObj = useMemo(() => parseIsoDate(anchorDate), [anchorDate]);
  const monthMeta = useMemo(
    () => getMonthGridRange(anchorObj.getUTCFullYear(), anchorObj.getUTCMonth()),
    [anchorObj],
  );
  const weekStart = useMemo(() => getWeekStartMonday(anchorDate), [anchorDate]);
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysIso(weekStart, i)),
    [weekStart],
  );

  // Ensure mobile selected day stays inside visible week
  useEffect(() => {
    if (!weekDays.includes(mobileSelectedDay)) {
      setMobileSelectedDay(weekDays[0]);
    }
  }, [weekDays, mobileSelectedDay]);

  const { rangeStart, rangeEnd } = useMemo(() => {
    if (viewMode === 'month' && supportsMonth) {
      return { rangeStart: monthMeta.gridStart, rangeEnd: monthMeta.gridEnd };
    }
    if (viewMode === 'week') {
      return { rangeStart: weekDays[0], rangeEnd: weekDays[6] };
    }
    return { rangeStart: anchorDate, rangeEnd: anchorDate };
  }, [viewMode, supportsMonth, monthMeta, weekDays, anchorDate]);

  const occurrences = useMemo(
    () => projectActivitiesToRange(activities, rangeStart, rangeEnd),
    [activities, rangeStart, rangeEnd],
  );

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarOccurrence[]>();
    for (const occ of occurrences) {
      const list = map.get(occ.date) ?? [];
      list.push(occ);
      map.set(occ.date, list);
    }
    return map;
  }, [occurrences]);

  function navigatePeriod(direction: -1 | 1) {
    setPopoverDay(null);
    if (viewMode === 'month' && supportsMonth) {
      const d = parseIsoDate(anchorDate);
      d.setUTCMonth(d.getUTCMonth() + direction, 1);
      setAnchorDate(toIsoDate(d));
    } else if (viewMode === 'week') {
      setAnchorDate(addDaysIso(anchorDate, direction * 7));
    } else {
      setAnchorDate(addDaysIso(anchorDate, direction));
    }
  }

  function goToday() {
    setPopoverDay(null);
    setAnchorDate(todayIso);
    setMobileSelectedDay(todayIso);
  }

  const toolbarLabel = useMemo(() => {
    if (viewMode === 'month' && supportsMonth) {
      return `${ID_MONTHS_LONG[anchorObj.getUTCMonth()]} ${anchorObj.getUTCFullYear()}`;
    }
    if (viewMode === 'week') {
      const s = parseIsoDate(weekDays[0]);
      const e = parseIsoDate(weekDays[6]);
      const sMonth = ID_MONTHS_SHORT[s.getUTCMonth()];
      const eMonth = ID_MONTHS_SHORT[e.getUTCMonth()];
      if (sMonth === eMonth) {
        return `${s.getUTCDate()} – ${e.getUTCDate()} ${eMonth} ${e.getUTCFullYear()}`;
      }
      return `${s.getUTCDate()} ${sMonth} – ${e.getUTCDate()} ${eMonth} ${e.getUTCFullYear()}`;
    }
    return `${anchorObj.getUTCDate()} ${ID_MONTHS_LONG[anchorObj.getUTCMonth()]} ${anchorObj.getUTCFullYear()}`;
  }, [viewMode, supportsMonth, anchorObj, weekDays]);

  const monthDays = useMemo(() => {
    const list: string[] = [];
    let cursor = monthMeta.gridStart;
    while (cursor <= monthMeta.gridEnd && list.length < 42) {
      list.push(cursor);
      cursor = addDaysIso(cursor, 1);
    }
    return list;
  }, [monthMeta]);

  function chipClasses(occ: CalendarOccurrence): string {
    if (occ.activity.type === 'routine') {
      return 'bg-[#0F5C4C]/12 text-[#0F5C4C] border-[#0F5C4C]/30 hover:bg-[#0F5C4C]/20';
    }
    return 'bg-[#B68D40]/15 text-[#7E5E22] border-[#B68D40]/40 hover:bg-[#B68D40]/25';
  }

  function renderChip(occ: CalendarOccurrence) {
    return (
      <button
        key={occ.occurrenceKey}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelectActivity(occ.activity);
        }}
        className={`w-full text-left rounded-md border px-1.5 py-0.5 text-[11px] font-medium truncate transition-colors cursor-pointer ${chipClasses(occ)}`}
      >
        {!occ.isAllDay && occ.startTime ? (
          <span className="font-mono text-[10px] mr-1">{occ.startTime}</span>
        ) : null}
        <span>{occ.activity.title}</span>
      </button>
    );
  }

  return (
    <section className="rounded-xl bg-white border border-[#D5DCE4] shadow-2xs overflow-hidden">
      {/* Toolbar Kalender */}
      <div className="bg-[#F6F8FB] border-b border-[#D5DCE4] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goToday}
            className="rounded-lg border border-[#D5DCE4] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E293B] hover:border-[#0F5C4C] hover:text-[#0F5C4C] cursor-pointer"
          >
            Hari Ini
          </button>
          <div className="inline-flex items-center rounded-lg border border-[#D5DCE4] bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => navigatePeriod(-1)}
              aria-label="Periode Sebelumnya"
              className="p-1.5 text-[#5B6B7C] hover:bg-[#ECEFF4] hover:text-[#1E293B] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigatePeriod(1)}
              aria-label="Periode Berikutnya"
              className="p-1.5 text-[#5B6B7C] hover:bg-[#ECEFF4] hover:text-[#1E293B] border-l border-[#D5DCE4] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <h3 className="text-sm sm:text-base font-bold text-[#1E293B] ml-1">{toolbarLabel}</h3>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 text-[#0F5C4C] font-semibold">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0F5C4C]" />
              Rutin
            </span>
            <span className="inline-flex items-center gap-1 text-[#7E5E22] font-semibold">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B68D40]" />
              Event Khusus
            </span>
          </div>

          <div
            role="group"
            aria-label="Mode Tampilan Kalender"
            className="inline-flex rounded-lg border border-[#D5DCE4] bg-white p-0.5"
          >
            {supportsMonth && (
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'month' ? 'bg-[#0F5C4C] text-white' : 'text-[#5B6B7C] hover:text-[#1E293B]'
                }`}
              >
                Bulan
              </button>
            )}
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'week' ? 'bg-[#0F5C4C] text-white' : 'text-[#5B6B7C] hover:text-[#1E293B]'
              }`}
            >
              Pekan
            </button>
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'day' ? 'bg-[#0F5C4C] text-white' : 'text-[#5B6B7C] hover:text-[#1E293B]'
              }`}
            >
              Hari
            </button>
          </div>
        </div>
      </div>

      {/* VIEW 1: MONTH (Desktop & Tablet Landscape only) */}
      {viewMode === 'month' && supportsMonth && (
        <div className="relative">
          <div className="grid grid-cols-7 border-b border-[#D5DCE4] bg-[#FAF8F3]">
            {WEEKDAY_HEADERS.map((day, idx) => (
              <div
                key={day}
                className={`py-2 text-center text-[11px] font-bold uppercase tracking-wider ${
                  idx === 4 ? 'text-[#0F5C4C] bg-[#0F5C4C]/5' : 'text-[#5B6B7C]'
                }`}
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 auto-rows-[minmax(112px,auto)] divide-x divide-y divide-[#D5DCE4]">
            {monthDays.map((iso) => {
              const d = parseIsoDate(iso);
              const isCurrentMonth = d.getUTCMonth() === anchorObj.getUTCMonth();
              const isToday = iso === todayIso;
              const isFriday = d.getUTCDay() === 5;
              const dayOccs = byDate.get(iso) ?? [];
              const visibleOccs = dayOccs.slice(0, 3);
              const overflowCount = dayOccs.length - visibleOccs.length;

              return (
                <div
                  key={iso}
                  onClick={() => {
                    if (!readOnly) onSelectEmptyDate(iso);
                  }}
                  className={`p-1.5 flex flex-col gap-1 transition-colors ${
                    !isCurrentMonth ? 'bg-[#F6F8FB]/70 text-[#5B6B7C]/60' : isFriday ? 'bg-[#0F5C4C]/[0.025]' : 'bg-white'
                  } ${!readOnly ? 'hover:bg-[#FAF8F3] cursor-pointer' : ''}`}
                >
                  <div className="flex items-center justify-between px-0.5">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                        isToday ? 'bg-[#0F5C4C] text-white' : 'text-[#1E293B]'
                      }`}
                    >
                      {d.getUTCDate()}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {visibleOccs.map((occ) => renderChip(occ))}
                    {overflowCount > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPopoverDay(iso);
                        }}
                        className="w-full text-left px-1.5 py-0.5 text-[11px] font-semibold text-[#1565C0] hover:underline cursor-pointer"
                      >
                        +{overflowCount} lainnya
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {popoverDay && (
            <div
              role="dialog"
              aria-label={`Kegiatan tanggal ${popoverDay}`}
              className="fixed inset-0 z-40 flex items-center justify-center bg-black/25 p-4"
              onClick={() => setPopoverDay(null)}
            >
              <div
                className="w-full max-w-sm rounded-xl bg-white border border-[#D5DCE4] shadow-xl p-4 space-y-3"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-[#D5DCE4] pb-2">
                  <h4 className="text-sm font-bold text-[#1E293B]">Jadwal {popoverDay}</h4>
                  <button
                    type="button"
                    onClick={() => setPopoverDay(null)}
                    className="rounded-lg p-1 text-[#5B6B7C] hover:bg-[#ECEFF4] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="space-y-1.5 max-h-72 overflow-y-auto">
                  {(byDate.get(popoverDay) ?? []).map((occ) => renderChip(occ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: WEEK */}
      {viewMode === 'week' && (
        <div>
          {/* Mobile Ergonomic Strip + Daily Agenda List */}
          <div className="md:hidden">
            <div className="grid grid-cols-7 border-b border-[#D5DCE4] bg-[#FAF8F3] p-1.5 gap-1">
              {weekDays.map((iso, idx) => {
                const d = parseIsoDate(iso);
                const selected = iso === mobileSelectedDay;
                const isToday = iso === todayIso;
                const count = (byDate.get(iso) ?? []).length;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setMobileSelectedDay(iso)}
                    className={`flex flex-col items-center py-1.5 rounded-lg text-center transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#0F5C4C] text-white'
                        : isToday
                          ? 'bg-[#0F5C4C]/10 text-[#0F5C4C]'
                          : 'text-[#1E293B]'
                    }`}
                  >
                    <span className="text-[10px] font-semibold uppercase">{WEEKDAY_HEADERS[idx]}</span>
                    <span className="text-xs font-bold tabular-nums mt-0.5">{d.getUTCDate()}</span>
                    <span
                      className={`mt-1 h-1.5 w-1.5 rounded-full ${
                        count > 0 ? (selected ? 'bg-white' : 'bg-[#B68D40]') : 'bg-transparent'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#1E293B]">Jadwal {mobileSelectedDay}</p>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => onSelectEmptyDate(mobileSelectedDay)}
                    className="text-xs font-semibold text-[#1565C0] hover:underline cursor-pointer"
                  >
                    + Tambah di tanggal ini
                  </button>
                )}
              </div>

              {(byDate.get(mobileSelectedDay) ?? []).length === 0 ? (
                <p className="py-6 text-center text-xs text-[#5B6B7C]">
                  Tidak ada kegiatan pada tanggal ini.
                </p>
              ) : (
                <div className="space-y-2">
                  {(byDate.get(mobileSelectedDay) ?? []).map((occ) => (
                    <button
                      key={occ.occurrenceKey}
                      type="button"
                      onClick={() => onSelectActivity(occ.activity)}
                      className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${chipClasses(occ)}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">{occ.activity.title}</span>
                        <span className="text-[10px] font-semibold uppercase">
                          {occ.activity.type === 'routine' ? 'Rutin' : occ.activity.status}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-3 text-[11px] opacity-85">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {occ.isAllDay ? 'Sepanjang Hari' : `${occ.startTime ?? '--:--'} - ${occ.endTime ?? 'Selesai'}`}
                        </span>
                        {occ.activity.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {occ.activity.location}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Tablet & Desktop 7-Col Week Grid */}
          <div className="hidden md:block overflow-x-auto">
            <div className="min-w-[760px]">
              {/* Day Headers */}
              <div className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-[#D5DCE4] bg-[#FAF8F3]">
                <div className="py-2 text-center text-[10px] font-semibold text-[#5B6B7C]">WIB</div>
                {weekDays.map((iso, idx) => {
                  const d = parseIsoDate(iso);
                  const isToday = iso === todayIso;
                  return (
                    <div
                      key={iso}
                      onClick={() => {
                        if (!readOnly) onSelectEmptyDate(iso);
                      }}
                      className={`py-2 text-center border-l border-[#D5DCE4] ${
                        idx === 4 ? 'bg-[#0F5C4C]/5' : ''
                      } ${!readOnly ? 'cursor-pointer hover:bg-[#ECEFF4]/60' : ''}`}
                    >
                      <p className="text-[10px] font-bold uppercase text-[#5B6B7C]">
                        {WEEKDAY_HEADERS[idx]}
                      </p>
                      <span
                        className={`mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                          isToday ? 'bg-[#0F5C4C] text-white' : 'text-[#1E293B]'
                        }`}
                      >
                        {d.getUTCDate()}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* All-Day Row */}
              <div className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-[#D5DCE4] bg-[#F6F8FB]/70">
                <div className="p-1.5 text-[10px] font-semibold text-[#5B6B7C] text-center">
                  All-Day
                </div>
                {weekDays.map((iso) => {
                  const allDayOccs = (byDate.get(iso) ?? []).filter((o) => o.isAllDay);
                  return (
                    <div
                      key={iso}
                      onClick={() => {
                        if (!readOnly) onSelectEmptyDate(iso);
                      }}
                      className="p-1 border-l border-[#D5DCE4] space-y-1 min-h-[34px]"
                    >
                      {allDayOccs.map((occ) => renderChip(occ))}
                    </div>
                  );
                })}
              </div>

              {/* Hourly Rows 04:00 - 22:00 */}
              <div className="max-h-[540px] overflow-y-auto divide-y divide-[#D5DCE4]/70">
                {HOURS_GRID.map((hour) => {
                  const hourPrefix = `${String(hour).padStart(2, '0')}:`;
                  return (
                    <div key={hour} className="grid grid-cols-[64px_repeat(7,1fr)] min-h-[42px]">
                      <div className="px-2 py-1 text-[10px] font-mono text-[#5B6B7C] text-right">
                        {hourPrefix}00
                      </div>
                      {weekDays.map((iso) => {
                        const slotOccs = (byDate.get(iso) ?? []).filter(
                          (o) => !o.isAllDay && o.startTime?.startsWith(hourPrefix.slice(0, 2)),
                        );
                        return (
                          <div
                            key={iso}
                            onClick={() => {
                              if (!readOnly) onSelectEmptyDate(iso);
                            }}
                            className={`p-0.5 border-l border-[#D5DCE4] space-y-0.5 ${
                              !readOnly ? 'hover:bg-[#FAF8F3] cursor-pointer' : ''
                            }`}
                          >
                            {slotOccs.map((occ) => renderChip(occ))}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: DAY / AGENDA */}
      {viewMode === 'day' && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#5B6B7C]">
              Agenda Harian • {(byDate.get(anchorDate) ?? []).length} kegiatan
            </p>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onSelectEmptyDate(anchorDate)}
                className="text-xs font-semibold text-[#1565C0] hover:underline cursor-pointer"
              >
                + Tambah Kegiatan Hari Ini
              </button>
            )}
          </div>

          {(byDate.get(anchorDate) ?? []).length === 0 ? (
            <div className="rounded-xl bg-[#F6F8FB] border border-[#D5DCE4] p-8 text-center text-xs text-[#5B6B7C]">
              Belum ada jadwal kegiatan pada tanggal {anchorDate}.
            </div>
          ) : (
            <div className="space-y-2.5">
              {(byDate.get(anchorDate) ?? []).map((occ) => (
                <button
                  key={occ.occurrenceKey}
                  type="button"
                  onClick={() => onSelectActivity(occ.activity)}
                  className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${chipClasses(occ)}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold">{occ.activity.title}</span>
                    <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold uppercase">
                      {occ.activity.type === 'routine' ? 'Kegiatan Rutin' : occ.activity.category}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-4 text-xs opacity-90">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {occ.isAllDay
                        ? 'Sepanjang Hari'
                        : `${occ.startTime ?? '--:--'} – ${occ.endTime ?? 'Selesai'} WIB`}
                    </span>
                    {occ.activity.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {occ.activity.location}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
