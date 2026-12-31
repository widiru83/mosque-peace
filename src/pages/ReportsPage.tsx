import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSearchParams } from 'react-router-dom';
import {
  Copy,
  Check,
  FileDown,
  MessageSquareText,
  CalendarRange,
  AlertCircle,
} from 'lucide-react';
import { db } from '../db/database';
import {
  buildReportDataset,
  generateWhatsAppReportText,
  getLatestJumatKamisRange,
  getMonthRange,
  type ReportPreset,
} from '../services/reportService';
import { formatRupiah } from '../theme/tokens';
import { PageHeader } from '../components/layout/PageHeader';

export function ReportsPage() {
  const [searchParams] = useSearchParams();
  const initialPreset = searchParams.get('preset');

  const profiles = useLiveQuery(() => db.mosqueProfile.toArray(), [], []);
  const funds = useLiveQuery(() => db.funds.orderBy('sortOrder').toArray(), [], []);
  const accounts = useLiveQuery(() => db.accounts.orderBy('sortOrder').toArray(), [], []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], []);
  const activities = useLiveQuery(() => db.activities.toArray(), [], []);
  const mediaFiles = useLiveQuery(() => db.mediaFiles.toArray(), [], []);
  const members = useLiveQuery(() => db.committeeMembers.toArray(), [], []);

  const profile = useMemo(() => profiles.find((p) => !p.deletedAt), [profiles]);
  const activeFunds = useMemo(() => funds.filter((f) => !f.deletedAt), [funds]);
  const activeAccounts = useMemo(() => accounts.filter((a) => !a.deletedAt), [accounts]);
  const specialEvents = useMemo(
    () => activities.filter((a) => !a.deletedAt && a.type === 'event'),
    [activities],
  );
  const logoMedia = useMemo(
    () => mediaFiles.find((m) => !m.deletedAt && m.kind === 'logo'),
    [mediaFiles],
  );

  const defaultWeekly = useMemo(() => getLatestJumatKamisRange(), []);
  const [preset, setPreset] = useState<ReportPreset>(
    initialPreset === 'weekly_jumat' ? 'weekly_jumat' : 'weekly_jumat',
  );
  const [monthKey, setMonthKey] = useState(new Date().toISOString().slice(0, 7));
  const [eventId, setEventId] = useState('');
  const [startDate, setStartDate] = useState(defaultWeekly.startDate);
  const [endDate, setEndDate] = useState(defaultWeekly.endDate);
  const [fundId, setFundId] = useState('all');
  const [includePaymentInfo, setIncludePaymentInfo] = useState(true);

  const [copied, setCopied] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    if (preset === 'weekly_jumat') {
      const r = getLatestJumatKamisRange();
      setStartDate(r.startDate);
      setEndDate(r.endDate);
    } else if (preset === 'monthly') {
      const r = getMonthRange(monthKey);
      setStartDate(r.startDate);
      setEndDate(r.endDate);
    } else if (preset === 'event') {
      const ev = specialEvents.find((e) => e.id === eventId) ?? specialEvents[0];
      if (ev) {
        if (!eventId) setEventId(ev.id);
        setStartDate(ev.startDate);
        setEndDate(ev.endDate || new Date().toISOString().slice(0, 10));
      }
    }
  }, [preset, monthKey, eventId, specialEvents]);

  const dataset = useMemo(
    () =>
      buildReportDataset({
        options: { preset, startDate, endDate, fundId, eventId },
        funds: activeFunds,
        accounts: activeAccounts,
        transactions,
        activities,
        mediaFiles,
        members,
      }),
    [preset, startDate, endDate, fundId, eventId, activeFunds, activeAccounts, transactions, activities, mediaFiles, members],
  );

  const waText = useMemo(
    () =>
      generateWhatsAppReportText({
        profile,
        dataset,
        includePaymentInfo,
      }),
    [profile, dataset, includePaymentInfo],
  );

  async function handleCopyWa() {
    await navigator.clipboard.writeText(waText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  async function handleExportPdf() {
    setPdfError(null);
    try {
      setPdfBusy(true);
      const { generatePdfReport } = await import('../services/pdfReportService');
      await generatePdfReport({
        profile,
        logoMedia,
        dataset,
        funds: activeFunds,
        accounts: activeAccounts,
      });
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Gagal membuat laporan PDF.');
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pelaporan Amanah DKM"
        title="Laporan WhatsApp & PDF"
        description="Susun laporan pekanan Jumat, bulanan, per event khusus, atau rentang custom per kantong dana tanpa mencampur dana amanah."
      />

      {/* Selector Periode & Filter */}
      <section className="rounded-2xl bg-white border border-[#E3DDD0] p-5 shadow-2xs space-y-4">
        <h3 className="text-sm font-semibold text-[#1C2421] flex items-center gap-2">
          <CalendarRange className="h-4 w-4 text-[#7E5E22]" aria-hidden="true" />
          <span>Periode &amp; Filter Kantong Dana</span>
        </h3>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'weekly_jumat', label: 'Laporan Jumat (Jumat–Kamis)' },
              { id: 'monthly', label: 'Bulanan' },
              { id: 'event', label: 'Per Event Khusus' },
              { id: 'custom', label: 'Rentang Custom' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                preset === p.id
                  ? 'bg-[#0F5C4C] text-white'
                  : 'bg-[#F2EFE9] text-[#1C2421] border border-[#E3DDD0]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {preset === 'monthly' && (
            <div>
              <label htmlFor="rep-month" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Pilih Bulan
              </label>
              <input
                id="rep-month"
                type="month"
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD0] px-3 py-2 text-sm"
              />
            </div>
          )}

          {preset === 'event' && (
            <div>
              <label htmlFor="rep-event" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Pilih Event Khusus
              </label>
              <select
                id="rep-event"
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD0] px-3 py-2 text-sm"
              >
                {specialEvents.length === 0 ? (
                  <option value="">Belum ada Event Khusus</option>
                ) : (
                  specialEvents.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="rep-start" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
              Tanggal Mulai
            </label>
            <input
              id="rep-start"
              type="date"
              value={startDate}
              onChange={(e) => {
                setPreset('custom');
                setStartDate(e.target.value);
              }}
              className="w-full rounded-xl border border-[#E3DDD0] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="rep-end" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
              Tanggal Akhir
            </label>
            <input
              id="rep-end"
              type="date"
              value={endDate}
              onChange={(e) => {
                setPreset('custom');
                setEndDate(e.target.value);
              }}
              className="w-full rounded-xl border border-[#E3DDD0] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="rep-fund" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
              Kantong Dana
            </label>
            <select
              id="rep-fund"
              value={fundId}
              onChange={(e) => setFundId(e.target.value)}
              className="w-full rounded-xl border border-[#E3DDD0] px-3 py-2 text-sm"
            >
              <option value="all">Semua Kantong Dana</option>
              {activeFunds.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Ringkasan Cepat */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="rounded-xl bg-[#FAF8F3] border border-[#E3DDD0] p-3">
            <p className="text-[11px] text-[#53605B]">Saldo Awal</p>
            <p className="mt-0.5 text-sm font-bold text-[#1C2421] tabular-nums">
              {formatRupiah(dataset.openingBalance)}
            </p>
          </div>
          <div className="rounded-xl bg-[#FAF8F3] border border-[#E3DDD0] p-3">
            <p className="text-[11px] text-[#53605B]">Pemasukan</p>
            <p className="mt-0.5 text-sm font-bold text-[#0F5C4C] tabular-nums">
              {formatRupiah(dataset.totalIncome)}
            </p>
          </div>
          <div className="rounded-xl bg-[#FAF8F3] border border-[#E3DDD0] p-3">
            <p className="text-[11px] text-[#53605B]">Pengeluaran</p>
            <p className="mt-0.5 text-sm font-bold text-red-700 tabular-nums">
              {formatRupiah(dataset.totalExpense)}
            </p>
          </div>
          <div className="rounded-xl bg-[#0F5C4C] text-white p-3">
            <p className="text-[11px] text-white/80">Saldo Akhir</p>
            <p className="mt-0.5 text-sm font-bold tabular-nums">
              {formatRupiah(dataset.closingBalance)}
            </p>
          </div>
        </div>
      </section>

      {/* WhatsApp & PDF Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-white border border-[#E3DDD0] p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#1C2421] flex items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-[#0F5C4C]" aria-hidden="true" />
              <span>Preview Teks WhatsApp</span>
            </h3>
            <label className="inline-flex items-center gap-2 text-xs text-[#1C2421] cursor-pointer">
              <input
                type="checkbox"
                checked={includePaymentInfo}
                onChange={(e) => setIncludePaymentInfo(e.target.checked)}
                className="rounded border-[#E3DDD0] text-[#0F5C4C]"
              />
              <span>Sertakan Rekening/QRIS</span>
            </label>
          </div>

          <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-xl bg-[#FAF8F3] border border-[#E3DDD0] p-4 font-sans text-xs leading-relaxed text-[#1C2421]">
            {waText}
          </pre>

          <button
            type="button"
            onClick={handleCopyWa}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F5C4C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B493C] transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Teks WhatsApp Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Salin Teks WA (1-Klik)</span>
              </>
            )}
          </button>
        </section>

        <section className="rounded-2xl bg-[#F2EFE9] border border-[#E3DDD0] p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[#1C2421] flex items-center gap-2">
              <FileDown className="h-4 w-4 text-[#7E5E22]" aria-hidden="true" />
              <span>Export Laporan PDF Resmi (A4)</span>
            </h3>
            <p className="text-xs text-[#53605B] leading-relaxed">
              Menghasilkan dokumen PDF A4 dengan Kop Masjid, ringkasan saldo per kantong dana &amp;
              posisi kas, tabel mutasi lintas halaman (tanpa transaksi <code>void</code>), progres
              RAB Event Khusus, grid foto dokumentasi (auto-downscale maks. 1200px JPEG 0.72), dan
              blok tanda tangan pengurus.
            </p>
            <ul className="text-xs text-[#53605B] space-y-1 pt-2">
              <li>• Jumlah transaksi dalam periode: {dataset.periodTransactions.length}</li>
              <li>• Foto dokumentasi kegiatan: {dataset.activityMedia.length}</li>
              <li>• Penandatangan aktif: {dataset.signers.length}</li>
            </ul>
          </div>

          {pdfError && (
            <div role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{pdfError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={pdfBusy}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#7E5E22] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#6A4F1C] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            <span>{pdfBusy ? 'Menyusun PDF...' : 'Unduh Laporan PDF (A4)'}</span>
          </button>
        </section>
      </div>
    </div>
  );
}
