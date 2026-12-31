import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Download, Share2, PlusCircle, TrendingUp } from 'lucide-react';
import type { Fund, MediaFile, MosqueProfile, Transaction } from '../../types/domain';
import { formatRupiah } from '../../theme/tokens';
import { isReadOnlyMode } from '../../security/readOnlyMode';
import { addDaysIso, toIsoDate } from '../../utils/calendarRecurrence';
import {
  computeCashflowTrend,
  formatCompactRupiahId,
  loadWeekCyclePreference,
  saveWeekCyclePreference,
  type TrendBucket,
  type TrendGranularityChoice,
  type TrendPreset,
  type WeekCycleMode,
} from '../../utils/cashflowTrend';
import {
  renderTrendChartPngBlob,
  triggerPngBlobDownload,
} from '../../utils/trendChartExport';

const PRESET_ITEMS: { id: TrendPreset; label: string }[] = [
  { id: '4w', label: '4 Minggu' },
  { id: '8w', label: '8 Minggu' },
  { id: '3m', label: '3 Bulan' },
  { id: '6m', label: '6 Bulan' },
  { id: '12m', label: '12 Bulan' },
  { id: 'custom', label: 'Custom' },
];

interface CashflowTrendCardProps {
  transactions: Transaction[];
  funds: Fund[];
  profile?: MosqueProfile;
  logoMedia?: MediaFile;
}

export function CashflowTrendCard({
  transactions,
  funds,
  profile,
  logoMedia,
}: CashflowTrendCardProps) {
  const navigate = useNavigate();
  const todayIso = toIsoDate(new Date());

  const [preset, setPreset] = useState<TrendPreset>('6m');
  const [fundId, setFundId] = useState<string>('all');
  const [weekCycle, setWeekCycle] = useState<WeekCycleMode>(() => loadWeekCyclePreference());
  const [customStart, setCustomStart] = useState(() => addDaysIso(todayIso, -29));
  const [customEnd, setCustomEnd] = useState(todayIso);
  const [customGranularity, setCustomGranularity] = useState<TrendGranularityChoice>('auto');
  const [showNetLine, setShowNetLine] = useState(true);

  const [activeBucket, setActiveBucket] = useState<TrendBucket | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [canShareFile, setCanShareFile] = useState(false);
  const [readOnly, setReadOnly] = useState(() => isReadOnlyMode());

  useEffect(() => {
    const onRo = () => setReadOnly(isReadOnlyMode());
    window.addEventListener('mp-readonly-changed', onRo);
    return () => window.removeEventListener('mp-readonly-changed', onRo);
  }, []);

  useEffect(() => {
    try {
      const dummy = new File([new Blob(['ok'])], 'trend.png', { type: 'image/png' });
      setCanShareFile(
        typeof navigator !== 'undefined' &&
          typeof navigator.share === 'function' &&
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: [dummy] }),
      );
    } catch {
      setCanShareFile(false);
    }
  }, []);

  const trend = useMemo(
    () =>
      computeCashflowTrend({
        transactions,
        preset,
        fundId,
        weekCycle,
        customStart,
        customEnd,
        customGranularity,
        todayIso,
      }),
    [transactions, preset, fundId, weekCycle, customStart, customEnd, customGranularity, todayIso],
  );

  // Clear selected bucket when dataset shape changes
  useEffect(() => {
    setActiveBucket(trend.buckets[trend.buckets.length - 1] ?? null);
  }, [trend.buckets]);

  const periodLabel = useMemo(() => {
    const found = PRESET_ITEMS.find((p) => p.id === preset);
    if (preset === 'custom') return `${trend.rangeStart} s.d. ${trend.rangeEnd}`;
    return found?.label ?? '6 Bulan';
  }, [preset, trend.rangeStart, trend.rangeEnd]);

  const fundLabel = useMemo(() => {
    if (fundId === 'all') return 'Semua Kantong Dana';
    return funds.find((f) => f.id === fundId)?.name ?? 'Kantong Dana';
  }, [fundId, funds]);

  function handleCycleChange(next: WeekCycleMode) {
    setWeekCycle(next);
    saveWeekCyclePreference(next);
  }

  async function handleDownloadPng() {
    setExportBusy(true);
    try {
      const { blob, fileName } = await renderTrendChartPngBlob({
        trend,
        profile,
        logoMedia,
        periodLabel,
        fundLabel,
        weekCycle,
        showNetLine,
      });
      triggerPngBlobDownload(blob, fileName);
    } finally {
      setExportBusy(false);
    }
  }

  async function handleSharePng() {
    if (!canShareFile) return;
    setExportBusy(true);
    try {
      const { blob, fileName } = await renderTrendChartPngBlob({
        trend,
        profile,
        logoMedia,
        periodLabel,
        fundLabel,
        weekCycle,
        showNetLine,
      });
      const file = new File([blob], fileName, { type: 'image/png' });
      await navigator.share({
        title: `Tren Kas ${profile?.name ?? 'Masjid'}`,
        text: `Tren Pemasukan & Pengeluaran (${periodLabel}) — ${fundLabel}`,
        files: [file],
      });
    } finally {
      setExportBusy(false);
    }
  }

  // SVG Chart Geometry
  const bucketCount = Math.max(1, trend.buckets.length);
  const svgW = Math.max(640, bucketCount * 68 + 80);
  const svgH = 260;
  const plotLeft = 68;
  const plotRight = svgW - 20;
  const plotTop = 18;
  const plotBottom = 224;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;
  const maxVal = Math.max(
    1,
    ...trend.buckets.map((b) => Math.max(b.income, b.expense)),
  );
  const slotW = plotW / bucketCount;
  const barW = Math.min(22, Math.max(8, slotW * 0.28));
  const barGap = 4;

  const netLinePath = trend.buckets
    .map((b, idx) => {
      const cx = plotLeft + idx * slotW + slotW / 2;
      const clamped = Math.max(0, Math.min(maxVal, b.net));
      const cy = plotBottom - (clamped / maxVal) * plotH;
      return `${idx === 0 ? 'M' : 'L'}${cx.toFixed(1)},${cy.toFixed(1)}`;
    })
    .join(' ');

  const unitLabel =
    trend.granularity === 'week' ? 'pekan' : trend.granularity === 'day' ? 'hari' : 'bulan';

  return (
    <section className="rounded-xl bg-white border border-[#D5DCE4] shadow-2xs overflow-hidden">
      {/* Header Strip */}
      <div className="bg-[#FAF8F3] border-b border-[#D5DCE4] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-[#1C2421] flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#0F5C4C]" aria-hidden="true" />
            <span>Tren Pemasukan &amp; Pengeluaran</span>
          </h3>
          <p className="text-[11px] text-[#5B6B7C]">
            {periodLabel} • {fundLabel} (tidak termasuk mutasi &amp; transaksi void)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canShareFile && (
            <button
              type="button"
              disabled={exportBusy}
              onClick={() => void handleSharePng()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5DCE4] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C2421] hover:bg-[#F2EFE9] disabled:opacity-50 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5 text-[#0F5C4C]" />
              <span>Bagikan</span>
            </button>
          )}
          <button
            type="button"
            disabled={exportBusy}
            onClick={() => void handleDownloadPng()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F5C4C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B493C] disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exportBusy ? 'Menyiapkan...' : 'Unduh PNG'}</span>
          </button>
        </div>
      </div>

      {/* Filter & Preset Controls */}
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Scrollable 1-line pill bar on mobile */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {PRESET_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPreset(item.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                  preset === item.id
                    ? 'bg-[#0F5C4C] text-white border-[#0F5C4C]'
                    : 'bg-[#FAF8F3] text-[#1C2421] border-[#D5DCE4] hover:bg-[#F2EFE9]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter Kantong Dana Grafik"
              value={fundId}
              onChange={(e) => setFundId(e.target.value)}
              className="rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5 text-xs text-[#1C2421]"
            >
              <option value="all">Semua Kantong Dana</option>
              {funds.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>

            {trend.granularity === 'week' && (
              <div className="inline-flex rounded-lg border border-[#D5DCE4] bg-[#FAF8F3] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleCycleChange('fri_thu')}
                  className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                    weekCycle === 'fri_thu' ? 'bg-white text-[#0F5C4C] shadow-2xs' : 'text-[#5B6B7C]'
                  }`}
                >
                  Jum–Kam
                </button>
                <button
                  type="button"
                  onClick={() => handleCycleChange('mon_sun')}
                  className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                    weekCycle === 'mon_sun' ? 'bg-white text-[#0F5C4C] shadow-2xs' : 'text-[#5B6B7C]'
                  }`}
                >
                  Sen–Ahd
                </button>
              </div>
            )}

            <label className="inline-flex items-center gap-1.5 text-xs text-[#1C2421] cursor-pointer px-1">
              <input
                type="checkbox"
                checked={showNetLine}
                onChange={(e) => setShowNetLine(e.target.checked)}
                className="rounded border-[#D5DCE4] text-[#7E5E22]"
              />
              <span>Garis Selisih</span>
            </label>
          </div>
        </div>

        {/* Custom Range & Granularity Override */}
        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl bg-[#FAF8F3] border border-[#D5DCE4] p-3 text-xs">
            <input
              type="date"
              aria-label="Tanggal Mulai Grafik"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5"
            />
            <span className="text-[#5B6B7C]">s.d.</span>
            <input
              type="date"
              aria-label="Tanggal Selesai Grafik"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5"
            />
            <select
              aria-label="Granularitas Custom"
              value={customGranularity}
              onChange={(e) => setCustomGranularity(e.target.value as TrendGranularityChoice)}
              className="rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5"
            >
              <option value="auto">Otomatis</option>
              <option value="day">Harian</option>
              <option value="week">Mingguan</option>
              <option value="month">Bulanan</option>
            </select>
          </div>
        )}

        {/* KPI Summary Row */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[#FAF8F3] border border-[#D5DCE4] p-3">
            <p className="text-[11px] text-[#5B6B7C]">Total Pemasukan</p>
            <p className="mt-0.5 text-sm sm:text-base font-bold text-[#0F5C4C] tabular-nums">
              {formatRupiah(trend.totalIncome)}
            </p>
            <p className="hidden sm:block text-[10px] text-[#5B6B7C] tabular-nums">
              Rata-rata {formatRupiah(trend.averageIncome)} / {unitLabel}
            </p>
          </div>
          <div className="rounded-xl bg-[#FAF8F3] border border-[#D5DCE4] p-3">
            <p className="text-[11px] text-[#5B6B7C]">Total Pengeluaran</p>
            <p className="mt-0.5 text-sm sm:text-base font-bold text-[#B85245] tabular-nums">
              {formatRupiah(trend.totalExpense)}
            </p>
            <p className="hidden sm:block text-[10px] text-[#5B6B7C] tabular-nums">
              Rata-rata {formatRupiah(trend.averageExpense)} / {unitLabel}
            </p>
          </div>
          <div className="rounded-xl bg-[#FAF8F3] border border-[#D5DCE4] p-3">
            <p className="text-[11px] text-[#5B6B7C]">Selisih Bersih</p>
            <p
              className={`mt-0.5 text-sm sm:text-base font-bold tabular-nums ${
                trend.totalNet >= 0 ? 'text-[#0F5C4C]' : 'text-[#B85245]'
              }`}
            >
              {formatRupiah(trend.totalNet)}
            </p>
            <p className="hidden sm:block text-[10px] text-[#5B6B7C] tabular-nums">
              Rata-rata {formatRupiah(trend.averageNet)} / {unitLabel}
            </p>
          </div>
        </div>

        {/* Empty State or Interactive SVG Chart */}
        {!trend.hasAnyData ? (
          <div className="rounded-xl bg-[#FAF8F3] border border-[#D5DCE4] p-8 text-center space-y-3">
            <TrendingUp className="mx-auto h-7 w-7 text-[#B68D40]" aria-hidden="true" />
            <p className="text-xs sm:text-sm font-medium text-[#5B6B7C]">
              Belum ada pemasukan atau pengeluaran pada rentang <strong>{periodLabel}</strong> ({fundLabel}).
            </p>
            {!readOnly && (
              <button
                type="button"
                onClick={() => navigate('/catat')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5C4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B493C] cursor-pointer"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>Catat Transaksi</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* Active Bucket Detail Summary Bar (Mobile & Desktop) */}
            {activeBucket && (
              <div className="rounded-lg bg-[#F2EFE9] border border-[#D5DCE4] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#1C2421]">{activeBucket.detailLabel}</span>
                <div className="flex flex-wrap items-center gap-3 tabular-nums">
                  <span className="text-[#0F5C4C] font-semibold">
                    Masuk: {formatRupiah(activeBucket.income)}
                  </span>
                  <span className="text-[#B85245] font-semibold">
                    Keluar: {formatRupiah(activeBucket.expense)}
                  </span>
                  <span className="text-[#7E5E22] font-bold">
                    Bersih: {formatRupiah(activeBucket.net)}
                  </span>
                </div>
              </div>
            )}

            {/* Responsive Horizontal-Scroll SVG Container */}
            <div className="overflow-x-auto pb-1">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full min-w-[540px] h-auto select-none"
                role="img"
                aria-label="Grafik Tren Pemasukan dan Pengeluaran"
              >
                {/* Y-axis Grid & Compact Labels */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const yy = plotBottom - plotH * ratio;
                  const val = Math.round(maxVal * ratio);
                  return (
                    <g key={ratio}>
                      <line
                        x1={plotLeft}
                        x2={plotRight}
                        y1={yy}
                        y2={yy}
                        stroke="#E5DFD3"
                        strokeWidth={1}
                      />
                      <text
                        x={plotLeft - 8}
                        y={yy + 3.5}
                        textAnchor="end"
                        fill="#5B6B7C"
                        fontSize="10.5"
                      >
                        {formatCompactRupiahId(val)}
                      </text>
                    </g>
                  );
                })}

                {/* Grouped Bars */}
                {trend.buckets.map((b, idx) => {
                  const cx = plotLeft + idx * slotW + slotW / 2;
                  const incH = (b.income / maxVal) * plotH;
                  const expH = (b.expense / maxVal) * plotH;
                  const incX = cx - barGap / 2 - barW;
                  const expX = cx + barGap / 2;
                  const isSelected = activeBucket?.key === b.key;

                  return (
                    <g
                      key={b.key}
                      onMouseEnter={() => setActiveBucket(b)}
                      onClick={() => setActiveBucket(b)}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <rect
                          x={plotLeft + idx * slotW + 2}
                          y={plotTop}
                          width={Math.max(8, slotW - 4)}
                          height={plotH}
                          rx={6}
                          fill="#B68D40"
                          fillOpacity={0.08}
                        />
                      )}

                      <rect
                        x={incX}
                        y={plotBottom - incH}
                        width={barW}
                        height={Math.max(2, incH)}
                        rx={3}
                        fill="#0F5C4C"
                      />
                      <rect
                        x={expX}
                        y={plotBottom - expH}
                        width={barW}
                        height={Math.max(2, expH)}
                        rx={3}
                        fill="#B85245"
                      />

                      <text
                        x={cx}
                        y={plotBottom + 16}
                        textAnchor="middle"
                        fill={isSelected ? '#0F5C4C' : '#5B6B7C'}
                        fontWeight={isSelected ? '700' : '500'}
                        fontSize="10.5"
                      >
                        {b.label}
                      </text>
                    </g>
                  );
                })}

                {/* Optional Net Trend Line */}
                {showNetLine && trend.buckets.length > 1 && (
                  <g className="pointer-events-none">
                    <path d={netLinePath} fill="none" stroke="#7E5E22" strokeWidth={2.2} />
                    {trend.buckets.map((b, idx) => {
                      const cx = plotLeft + idx * slotW + slotW / 2;
                      const clamped = Math.max(0, Math.min(maxVal, b.net));
                      const cy = plotBottom - (clamped / maxVal) * plotH;
                      return (
                        <circle
                          key={`dot-${b.key}`}
                          cx={cx}
                          cy={cy}
                          r={3.5}
                          fill="#B68D40"
                          stroke="#FFFFFF"
                          strokeWidth={1.5}
                        />
                      );
                    })}
                  </g>
                )}
              </svg>
            </div>

            {/* Compact Legend */}
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#5B6B7C] pt-1">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#1C2421]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0F5C4C]" />
                Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#1C2421]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#B85245]" />
                Pengeluaran
              </span>
              {showNetLine && (
                <span className="inline-flex items-center gap-1.5 font-medium text-[#1C2421]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#B68D40]" />
                  Selisih Bersih
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
