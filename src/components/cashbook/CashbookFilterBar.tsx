import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Unlock,
  Search,
  SlidersHorizontal,
  RotateCcw,
  X,
} from 'lucide-react';
import type { Account, Activity, Fund, TransactionType } from '../../types/domain';
import type {
  CashbookFilterState,
  CashbookPeriodPreset,
  CashbookSortOrder,
} from '../../hooks/useCashbookQuery';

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

export function formatMonthYearLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = Number(mStr) || new Date().getMonth() + 1;
  return `${ID_MONTHS_LONG[m - 1] ?? 'Bulan'} ${y}`;
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Date.UTC(Number(yStr) || 2026, (Number(mStr) || 1) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

interface CashbookFilterBarProps {
  filters: CashbookFilterState;
  onUpdateFilters: (patch: Partial<CashbookFilterState>) => void;
  onResetFilters: () => void;
  funds: Fund[];
  accounts: Account[];
  activities: Activity[];
  isMonthLocked: boolean;
  readOnly: boolean;
  onToggleMonthLock: () => void;
}

export function CashbookFilterBar({
  filters,
  onUpdateFilters,
  onResetFilters,
  funds,
  accounts,
  activities,
  isMonthLocked,
  readOnly,
  onToggleMonthLock,
}: CashbookFilterBarProps) {
  const [searchDraft, setSearchDraft] = useState(filters.search);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Sync draft when filters are reset externally
  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  // 250ms debounce for search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchDraft !== filters.search) {
        onUpdateFilters({ search: searchDraft });
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchDraft, filters.search, onUpdateFilters]);

  const activeFilterCount =
    (filters.fundId !== 'all' ? 1 : 0) +
    (filters.type !== 'all' ? 1 : 0) +
    (filters.accountId !== 'all' ? 1 : 0) +
    (filters.activityId !== 'all' ? 1 : 0) +
    (filters.sort !== 'newest' ? 1 : 0) +
    (filters.showVoided ? 1 : 0) +
    (filters.search.trim() ? 1 : 0);

  const periodBadge =
    filters.preset === 'month'
      ? formatMonthYearLabel(filters.monthKey)
      : filters.preset === 'last3months'
        ? '3 Bulan Terakhir'
        : filters.preset === 'year'
          ? `Tahun ${filters.monthKey.slice(0, 4)}`
          : filters.preset === 'all'
            ? 'Semua Waktu'
            : `${filters.customStart || '...'} s.d. ${filters.customEnd || '...'}`;

  const renderFilterSelects = (isMobile = false) => (
    <div className={isMobile ? 'space-y-3' : 'flex flex-wrap items-center gap-2'}>
      <select
        aria-label="Filter Kantong Dana"
        value={filters.fundId}
        onChange={(e) => onUpdateFilters({ fundId: e.target.value })}
        className={`${isMobile ? 'w-full' : ''} rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5 text-xs text-[#1C2421]`}
      >
        <option value="all">Semua Kantong Dana</option>
        {funds.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter Jenis Transaksi"
        value={filters.type}
        onChange={(e) => onUpdateFilters({ type: e.target.value as 'all' | TransactionType })}
        className={`${isMobile ? 'w-full' : ''} rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5 text-xs text-[#1C2421]`}
      >
        <option value="all">Semua Jenis</option>
        <option value="income">Pemasukan</option>
        <option value="expense">Pengeluaran</option>
        <option value="transfer">Mutasi Antar-Akun</option>
      </select>

      <select
        aria-label="Filter Akun Kas"
        value={filters.accountId}
        onChange={(e) => onUpdateFilters({ accountId: e.target.value })}
        className={`${isMobile ? 'w-full' : ''} rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5 text-xs text-[#1C2421]`}
      >
        <option value="all">Semua Akun Kas</option>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter Kegiatan"
        value={filters.activityId}
        onChange={(e) => onUpdateFilters({ activityId: e.target.value })}
        className={`${isMobile ? 'w-full' : 'max-w-[170px]'} rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5 text-xs text-[#1C2421]`}
      >
        <option value="all">Semua Kegiatan</option>
        {activities.map((act) => (
          <option key={act.id} value={act.id}>
            {act.title}
          </option>
        ))}
      </select>

      <select
        aria-label="Urutkan Transaksi"
        value={filters.sort}
        onChange={(e) => onUpdateFilters({ sort: e.target.value as CashbookSortOrder })}
        className={`${isMobile ? 'w-full' : ''} rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5 text-xs text-[#1C2421]`}
      >
        <option value="newest">Terbaru</option>
        <option value="oldest">Terlama</option>
        <option value="amount_desc">Nominal Terbesar</option>
      </select>

      <label className="inline-flex items-center gap-1.5 text-xs text-[#1C2421] cursor-pointer px-1">
        <input
          type="checkbox"
          checked={filters.showVoided}
          onChange={(e) => onUpdateFilters({ showVoided: e.target.checked })}
          className="rounded border-[#D5DCE4] text-[#0F5C4C]"
        />
        <span>Tampilkan Batal (Void)</span>
      </label>
    </div>
  );

  return (
    <section className="rounded-xl bg-[#FAF8F3] border border-[#D5DCE4] p-4 space-y-3">
      {/* Row 1: Period Stepper + Presets + Period Lock */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Stepper < Bulan Tahun > */}
          <div className="inline-flex items-center rounded-lg border border-[#D5DCE4] bg-white overflow-hidden">
            <button
              type="button"
              onClick={() =>
                onUpdateFilters({
                  preset: 'month',
                  monthKey: shiftMonthKey(filters.monthKey, -1),
                })
              }
              aria-label="Bulan Sebelumnya"
              className="p-2 text-[#5B6B7C] hover:bg-[#F2EFE9] hover:text-[#1C2421] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 text-xs font-bold text-[#1C2421] min-w-[130px] text-center">
              {periodBadge}
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateFilters({
                  preset: 'month',
                  monthKey: shiftMonthKey(filters.monthKey, 1),
                })
              }
              aria-label="Bulan Berikutnya"
              className="p-2 text-[#5B6B7C] hover:bg-[#F2EFE9] hover:text-[#1C2421] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {filters.preset === 'month' && isMonthLocked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
              <Lock className="h-3 w-3" />
              Terkunci
            </span>
          )}

          {/* Quick Period Presets */}
          <div className="hidden sm:inline-flex rounded-lg border border-[#D5DCE4] bg-white p-0.5 text-[11px]">
            {(
              [
                { id: 'month', label: 'Bulan Ini' },
                { id: 'last3months', label: '3 Bulan' },
                { id: 'year', label: 'Tahun Ini' },
                { id: 'all', label: 'Semua Waktu' },
                { id: 'custom', label: 'Custom' },
              ] as { id: CashbookPeriodPreset; label: string }[]
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  onUpdateFilters(
                    p.id === 'month'
                      ? { preset: 'month', monthKey: new Date().toISOString().slice(0, 7) }
                      : { preset: p.id },
                  )
                }
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                  filters.preset === p.id
                    ? 'bg-[#0F5C4C] text-white'
                    : 'text-[#5B6B7C] hover:text-[#1C2421]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {filters.preset === 'month' && !readOnly && (
          <button
            type="button"
            onClick={onToggleMonthLock}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
              isMonthLocked
                ? 'bg-amber-100 border-amber-300 text-amber-900 hover:bg-amber-200'
                : 'bg-white border-[#B68D40]/60 text-[#0F5C4C] hover:bg-[#F2EFE9]'
            }`}
          >
            {isMonthLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5 text-[#7E5E22]" />}
            <span>{isMonthLocked ? 'Buka Kunci' : 'Kunci Bulan'}</span>
          </button>
        )}
      </div>

      {/* Custom Date Range Inputs */}
      {filters.preset === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            aria-label="Tanggal Mulai"
            value={filters.customStart}
            onChange={(e) => onUpdateFilters({ customStart: e.target.value })}
            className="rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5"
          />
          <span className="text-[#5B6B7C]">s.d.</span>
          <input
            type="date"
            aria-label="Tanggal Akhir"
            value={filters.customEnd}
            onChange={(e) => onUpdateFilters({ customEnd: e.target.value })}
            className="rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5"
          />
        </div>
      )}

      {/* Row 2: Search + Desktop Inline Filters OR Mobile Filter Trigger */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#7E5E22]" />
          <input
            type="text"
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder="Cari no. bukti, kategori, catatan, kegiatan, atau PIC..."
            className="w-full rounded-lg border border-[#D5DCE4] bg-white pl-8 pr-3 py-1.5 text-xs text-[#1C2421] focus:border-[#0F5C4C] focus:outline-none"
          />
        </div>

        {/* Mobile Filter Drawer Trigger */}
        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className="lg:hidden inline-flex items-center gap-1.5 rounded-lg border border-[#D5DCE4] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C2421] cursor-pointer"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#0F5C4C]" />
          <span>Filter</span>
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-[#0F5C4C] text-white px-1.5 py-0.2 text-[10px] font-bold tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </button>

        {/* Desktop Reset Button */}
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onResetFilters}
            className="hidden lg:inline-flex items-center gap-1 rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#7E5E22] hover:bg-[#F2EFE9] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset Filter</span>
          </button>
        )}
      </div>

      {/* Desktop Inline Filter Dropdowns */}
      <div className="hidden lg:block">{renderFilterSelects(false)}</div>

      {/* Mobile Bottom Sheet / Drawer for Filters */}
      {mobileSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter Buku Kas"
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/40 backdrop-blur-xs"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl bg-[#FAF8F3] border-t border-[#D5DCE4] p-5 space-y-4 max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#D5DCE4] pb-2.5">
              <h4 className="text-sm font-bold text-[#1C2421]">Filter &amp; Periode Buku Kas</h4>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="rounded-lg p-1 text-[#5B6B7C] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase text-[#5B6B7C]">Preset Periode</p>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {(
                  [
                    { id: 'month', label: 'Bulan Ini' },
                    { id: 'last3months', label: '3 Bulan' },
                    { id: 'year', label: 'Tahun Ini' },
                    { id: 'all', label: 'Semua Waktu' },
                    { id: 'custom', label: 'Custom' },
                  ] as { id: CashbookPeriodPreset; label: string }[]
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      onUpdateFilters(
                        p.id === 'month'
                          ? { preset: 'month', monthKey: new Date().toISOString().slice(0, 7) }
                          : { preset: p.id },
                      )
                    }
                    className={`rounded-lg px-3 py-1.5 font-semibold border cursor-pointer ${
                      filters.preset === p.id
                        ? 'bg-[#0F5C4C] text-white border-[#0F5C4C]'
                        : 'bg-white text-[#1C2421] border-[#D5DCE4]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {renderFilterSelects(true)}

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  onResetFilters();
                  setMobileSheetOpen(false);
                }}
                className="flex-1 rounded-xl border border-[#D5DCE4] bg-white py-2.5 text-xs font-semibold text-[#7E5E22] cursor-pointer"
              >
                Reset Filter
              </button>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="flex-1 rounded-xl bg-[#0F5C4C] py-2.5 text-xs font-semibold text-white cursor-pointer"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
