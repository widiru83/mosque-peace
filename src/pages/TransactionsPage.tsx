import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSearchParams } from 'react-router-dom';
import {
  Lock,
  Ban,
  CheckCircle2,
  AlertCircle,
  ArrowLeftRight,
  TrendingUp,
  TrendingDown,
  Receipt,
  History,
  Paperclip,
  Plus,
  FileSpreadsheet,
  Download,
} from 'lucide-react';
import {
  exportCashbookCsv,
  exportCashbookExcel,
} from '../utils/cashbookExport';
import { db } from '../db/database';
import {
  createTransaction,
  isPeriodLocked,
  togglePeriodLock,
  voidTransaction,
} from '../services/financeService';
import { saveMediaFile } from '../services/mediaService';
import { isReadOnlyMode } from '../security/readOnlyMode';
import {
  useCashbookQuery,
  type CashbookFilterState,
} from '../hooks/useCashbookQuery';
import type { Transaction, TransactionType } from '../types/domain';
import { formatRupiah } from '../theme/tokens';
import { PageHeader } from '../components/layout/PageHeader';
import { RupiahInput } from '../components/common/RupiahInput';
import { MediaAttachmentPicker } from '../components/common/MediaAttachmentPicker';
import { CashbookFilterBar } from '../components/cashbook/CashbookFilterBar';
import { CashbookPagination } from '../components/cashbook/CashbookPagination';
import { CashbookMobileList } from '../components/cashbook/CashbookMobileList';
import { TransactionDetailModal } from '../components/cashbook/TransactionDetailModal';

const PAGE_SIZE_PREF_KEY = 'mosque_peace_cashbook_pagesize_v1';

function loadSavedPageSize(): number {
  try {
    const raw = Number(window.localStorage.getItem(PAGE_SIZE_PREF_KEY));
    return raw === 50 || raw === 100 ? raw : 25;
  } catch {
    return 25;
  }
}

interface TransactionsPageProps {
  quickRecordMode?: boolean;
}

export function TransactionsPage({ quickRecordMode = false }: TransactionsPageProps) {
  const [searchParams] = useSearchParams();
  const tableTopRef = useRef<HTMLDivElement | null>(null);
  const formTopRef = useRef<HTMLElement | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);

  const funds = useLiveQuery(() => db.funds.orderBy('sortOrder').toArray(), [], []);
  const accounts = useLiveQuery(() => db.accounts.orderBy('sortOrder').toArray(), [], []);
  const activities = useLiveQuery(() => db.activities.toArray(), [], []);
  const periodLocks = useLiveQuery(() => db.periodLocks.toArray(), [], []);
  const auditLogs = useLiveQuery(
    () => db.auditLogs.orderBy('createdAt').reverse().limit(12).toArray(),
    [],
    [],
  );

  const activeFunds = useMemo(() => funds.filter((f) => !f.deletedAt), [funds]);
  const activeAccounts = useMemo(() => accounts.filter((a) => !a.deletedAt), [accounts]);
  const activeActivities = useMemo(() => activities.filter((a) => !a.deletedAt), [activities]);

  const [readOnly, setReadOnly] = useState(() => isReadOnlyMode());
  useEffect(() => {
    const onRo = () => setReadOnly(isReadOnlyMode());
    window.addEventListener('mp-readonly-changed', onRo);
    return () => window.removeEventListener('mp-readonly-changed', onRo);
  }, []);

  // Form state
  const paramType = searchParams.get('type');
  const [showForm, setShowForm] = useState(quickRecordMode);
  const [txType, setTxType] = useState<TransactionType>(
    paramType === 'expense' || paramType === 'transfer' ? paramType : 'income',
  );
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState(0);
  const [fundId, setFundId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [activityId, setActivityId] = useState('');
  const [category, setCategory] = useState('Infaq / Shadaqah');
  const [picName, setPicName] = useState('Bendahara DKM');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [pendingReceiptFile, setPendingReceiptFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Cashbook Filters & Pagination State
  const [filters, setFilters] = useState<CashbookFilterState>(() => ({
    preset: 'month',
    monthKey: currentMonth,
    customStart: `${currentMonth}-01`,
    customEnd: today,
    search: '',
    fundId: 'all',
    type: 'all',
    accountId: 'all',
    activityId: 'all',
    sort: 'newest',
    showVoided: false,
  }));
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(() => loadSavedPageSize());
  const [mobileLimit, setMobileLimit] = useState(20);
  const [detailTx, setDetailTx] = useState<Transaction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (quickRecordMode) setShowForm(true);
  }, [quickRecordMode]);

  useEffect(() => {
    if (paramType === 'income' || paramType === 'expense' || paramType === 'transfer') {
      setTxType(paramType);
      setShowForm(true);
    }
  }, [paramType]);

  useEffect(() => {
    if (!fundId && activeFunds[0]) setFundId(activeFunds[0].id);
    if (!accountId && activeAccounts[0]) setAccountId(activeAccounts[0].id);
    if (!toAccountId && activeAccounts[1]) setToAccountId(activeAccounts[1].id);
  }, [activeFunds, activeAccounts, fundId, accountId, toAccountId]);

  const handleUpdateFilters = useCallback((patch: Partial<CashbookFilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
    setMobileLimit(20);
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters((prev) => ({
      ...prev,
      search: '',
      fundId: 'all',
      type: 'all',
      accountId: 'all',
      activityId: 'all',
      sort: 'newest',
      showVoided: false,
    }));
    setPage(1);
    setMobileLimit(20);
  }, []);

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    tableTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handlePageSizeChange(nextSize: number) {
    setPageSize(nextSize);
    setPage(1);
    try {
      window.localStorage.setItem(PAGE_SIZE_PREF_KEY, String(nextSize));
    } catch {
      // ignore
    }
  }

  const cashbook = useCashbookQuery({
    filters,
    page,
    pageSize,
    mobileLimit,
  });

  const formMonthKey = date.slice(0, 7);
  const isFormMonthLocked = isPeriodLocked(formMonthKey, periodLocks);
  const isFilterMonthLocked = isPeriodLocked(filters.monthKey, periodLocks);

  const fundMap = useMemo(
    () => new Map(activeFunds.map((f) => [f.id, f.name])),
    [activeFunds],
  );
  const accountMap = useMemo(
    () => new Map(activeAccounts.map((a) => [a.id, a.name])),
    [activeAccounts],
  );
  const activityMap = useMemo(
    () => new Map(activeActivities.map((a) => [a.id, a.title])),
    [activeActivities],
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (readOnly) return;
    setFormError(null);
    setFormSuccess(null);

    try {
      setSubmitting(true);
      const created = await createTransaction({
        date,
        type: txType,
        amount,
        fundId: fundId || activeFunds[0]?.id || '',
        accountId: accountId || activeAccounts[0]?.id || '',
        toAccountId: txType === 'transfer' ? toAccountId : null,
        activityId: activityId || null,
        category,
        picName,
        receiptNumber,
        notes,
        actorName: picName,
      });

      if (pendingReceiptFile) {
        await saveMediaFile({
          kind: 'receipt',
          linkedEntityId: created.id,
          file: pendingReceiptFile,
          caption: `Nota ${created.receiptNumber}`,
          actorName: picName,
        });
      }

      setAmount(0);
      setReceiptNumber('');
      setNotes('');
      setPendingReceiptFile(null);
      setFormSuccess(`Transaksi ${created.receiptNumber} berhasil dicatat.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleLock() {
    if (readOnly) return;
    setActionError(null);
    try {
      await togglePeriodLock(filters.monthKey, picName || 'Bendahara DKM');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mengubah kunci periode.');
    }
  }

  async function handleVoidTransaction(txId: string, reason: string) {
    await voidTransaction(txId, reason, picName || 'Bendahara DKM');
  }

  const hasNonPeriodFilters =
    filters.fundId !== 'all' ||
    filters.type !== 'all' ||
    filters.accountId !== 'all' ||
    filters.activityId !== 'all' ||
    Boolean(filters.search.trim());

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[260px]">
          <PageHeader
            eyebrow={quickRecordMode ? 'Catat Cepat • Buku Kas' : 'Keuangan Masjid yang Amanah'}
            title={quickRecordMode ? 'Catat Transaksi Cepat' : 'Buku Kas, Mutasi & Audit'}
            description="Dioptimalkan untuk ribuan transaksi dengan agregasi penuh, pagination bernomor (desktop), kartu terkelompok tanggal (mobile), dan detail lazy-load."
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={cashbook.filteredItems.length === 0}
            onClick={() =>
              exportCashbookCsv(
                cashbook.filteredItems,
                { fundMap, accountMap, activityMap },
                filters.preset === 'month' ? filters.monthKey : filters.preset,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C2421] hover:bg-[#F2EFE9] disabled:opacity-45 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#0F5C4C]" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            disabled={cashbook.filteredItems.length === 0}
            onClick={() =>
              exportCashbookExcel(
                cashbook.filteredItems,
                { fundMap, accountMap, activityMap },
                filters.preset === 'month' ? filters.monthKey : filters.preset,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#B68D40]/60 bg-[#FAF8F3] px-3.5 py-2 text-xs font-semibold text-[#7E5E22] hover:bg-[#F2EFE9] disabled:opacity-45 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#7E5E22]" />
            <span>Export Excel (.xls)</span>
          </button>
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5C4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B493C] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{showForm ? 'Sembunyikan Form Catat' : '+ Catat Transaksi'}</span>
          </button>
        )}
      </div>

      {/* Form Catat Transaksi */}
      {showForm && !readOnly && (
        <section
          ref={formTopRef}
          className="rounded-xl bg-white border border-[#D5DCE4] p-5 sm:p-6 shadow-2xs space-y-5"
        >
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'income', label: 'Pemasukan', icon: TrendingUp },
                { id: 'expense', label: 'Pengeluaran', icon: TrendingDown },
                { id: 'transfer', label: 'Mutasi Antar-Akun', icon: ArrowLeftRight },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = txType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setTxType(tab.id);
                    if (tab.id === 'income') setCategory('Infaq / Shadaqah');
                    if (tab.id === 'expense') setCategory('Operasional Masjid');
                    if (tab.id === 'transfer') setCategory('Mutasi Kas');
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F5C4C] text-white'
                      : 'bg-[#F2EFE9] text-[#1C2421] border border-[#D5DCE4] hover:bg-[#FAF8F3]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {isFormMonthLocked && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900"
            >
              <Lock className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
              <span>
                Periode <strong>{formMonthKey}</strong> sedang dikunci. Transaksi baru tidak dapat
                ditambahkan pada bulan ini sebelum kunci dibuka.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="tx-date" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                  Tanggal
                </label>
                <input
                  id="tx-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1C2421]"
                />
              </div>

              <div>
                <label htmlFor="tx-amount" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                  Nominal (Rupiah)
                </label>
                <RupiahInput
                  id="tx-amount"
                  value={amount}
                  onChange={setAmount}
                  required
                  disabled={isFormMonthLocked}
                />
              </div>

              <div>
                <label htmlFor="tx-category" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                  Kategori
                </label>
                <input
                  id="tx-category"
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1C2421]"
                />
              </div>

              {txType !== 'transfer' && (
                <div>
                  <label htmlFor="tx-fund" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                    Kantong Dana
                  </label>
                  <select
                    id="tx-fund"
                    value={fundId}
                    onChange={(e) => setFundId(e.target.value)}
                    className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1C2421]"
                  >
                    {activeFunds.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="tx-account" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                  {txType === 'transfer' ? 'Dari Akun Kas' : 'Akun Kas'}
                </label>
                <select
                  id="tx-account"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1C2421]"
                >
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              {txType === 'transfer' && (
                <div>
                  <label htmlFor="tx-to-account" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                    Ke Akun Kas Tujuan
                  </label>
                  <select
                    id="tx-to-account"
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                    className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1C2421]"
                  >
                    {activeAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {txType !== 'transfer' && (
                <div>
                  <label htmlFor="tx-activity" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                    Tautkan Kegiatan (Opsional)
                  </label>
                  <select
                    id="tx-activity"
                    value={activityId}
                    onChange={(e) => setActivityId(e.target.value)}
                    className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1C2421]"
                  >
                    <option value="">-- Umum (Tidak terikat kegiatan) --</option>
                    {activeActivities.map((act) => (
                      <option key={act.id} value={act.id}>
                        [{act.type === 'routine' ? 'Rutin' : 'Event'}] {act.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="tx-pic" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                  Penanggung Jawab (PIC)
                </label>
                <input
                  id="tx-pic"
                  type="text"
                  value={picName}
                  onChange={(e) => setPicName(e.target.value)}
                  className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1C2421]"
                />
              </div>

              <div>
                <label htmlFor="tx-receipt-no" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                  No. Kwitansi (Otomatis jika kosong)
                </label>
                <input
                  id="tx-receipt-no"
                  type="text"
                  value={receiptNumber}
                  onChange={(e) => setReceiptNumber(e.target.value)}
                  placeholder="MP-YYYYMMDD-XXX"
                  className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1C2421]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="tx-notes" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Catatan
              </label>
              <input
                id="tx-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Keterangan tambahan transaksi..."
                className="w-full rounded-xl border border-[#D5DCE4] bg-white px-3.5 py-2 text-sm text-[#1C2421]"
              />
            </div>

            <div className="rounded-xl bg-[#FAF8F3] border border-[#D5DCE4] p-4 space-y-2">
              <MediaAttachmentPicker
                label="Lampiran Nota / Bukti Transaksi (Opsional)"
                helperText="Disimpan terpisah sebagai bukti transaksi (receipt). Maksimal 5 MB (JPG/PNG/WEBP)."
                onFileAccepted={(file) => setPendingReceiptFile(file)}
                disabled={isFormMonthLocked}
              />
              {pendingReceiptFile && (
                <p className="text-xs text-[#0F5C4C] font-medium flex items-center gap-1.5">
                  <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Siap dilampirkan: {pendingReceiptFile.name} (
                    {Math.round(pendingReceiptFile.size / 1024)} KB)
                  </span>
                </p>
              )}
            </div>

            {formError && (
              <div role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="flex items-center gap-2 rounded-xl bg-[#0F5C4C]/10 border border-[#0F5C4C]/30 px-3.5 py-2.5 text-xs text-[#0F5C4C] font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formSuccess}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || isFormMonthLocked}
                className="rounded-xl bg-[#0F5C4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B493C] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Menyimpan...' : 'Simpan Transaksi'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filter Bar & Period Stepper */}
      <CashbookFilterBar
        filters={filters}
        onUpdateFilters={handleUpdateFilters}
        onResetFilters={handleResetFilters}
        funds={activeFunds}
        accounts={activeAccounts}
        activities={activeActivities}
        isMonthLocked={isFilterMonthLocked}
        readOnly={readOnly}
        onToggleMonthLock={() => void handleToggleLock()}
      />

      {actionError && (
        <div role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Sticky Summary Strip (Full Filtered Aggregates) */}
      <section
        ref={tableTopRef}
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <div className="rounded-xl bg-white border border-[#D5DCE4] px-4 py-3">
          <p className="text-[11px] font-medium text-[#5B6B7C]">Total Pemasukan</p>
          <p className="mt-0.5 text-base font-bold text-[#0F5C4C] tabular-nums">
            {formatRupiah(cashbook.aggregates.totalIncome)}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-[#D5DCE4] px-4 py-3">
          <p className="text-[11px] font-medium text-[#5B6B7C]">Total Pengeluaran</p>
          <p className="mt-0.5 text-base font-bold text-red-700 tabular-nums">
            {formatRupiah(cashbook.aggregates.totalExpense)}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-[#D5DCE4] px-4 py-3">
          <p className="text-[11px] font-medium text-[#5B6B7C]">Arus Kas Bersih</p>
          <p className="mt-0.5 text-base font-bold text-[#1C2421] tabular-nums">
            {formatRupiah(cashbook.aggregates.netCashflow)}
          </p>
        </div>
        <div className="rounded-xl bg-[#F2EFE9] border border-[#D5DCE4] px-4 py-3">
          <p className="text-[11px] font-medium text-[#5B6B7C]">Transaksi Terfilter</p>
          <p className="mt-0.5 text-base font-bold text-[#7E5E22] tabular-nums">
            {cashbook.aggregates.activeCount} aktif
            {cashbook.aggregates.transferCount > 0
              ? ` (${cashbook.aggregates.transferCount} mutasi)`
              : ''}
          </p>
        </div>
      </section>

      {/* Smart Empty State vs Adaptive Desktop / Mobile Views */}
      {cashbook.filteredItems.length === 0 ? (
        <section className="rounded-xl bg-white border border-[#D5DCE4] p-8 text-center space-y-3">
          <p className="text-sm font-bold text-[#1C2421]">
            {hasNonPeriodFilters
              ? 'Tidak ada transaksi yang cocok dengan filter/pencarian ini.'
              : filters.preset === 'month'
                ? 'Belum ada transaksi di bulan ini.'
                : 'Belum ada transaksi tercatat.'}
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            {hasNonPeriodFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-xl border border-[#D5DCE4] bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#7E5E22] cursor-pointer"
              >
                Reset Filter
              </button>
            ) : (
              <>
                {filters.preset !== 'all' && (
                  <button
                    type="button"
                    onClick={() => handleUpdateFilters({ preset: 'all' })}
                    className="rounded-xl border border-[#D5DCE4] bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#1C2421] cursor-pointer"
                  >
                    Lihat Semua Waktu
                  </button>
                )}
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(true);
                      formTopRef.current?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="rounded-xl bg-[#0F5C4C] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    + Catat Transaksi
                  </button>
                )}
              </>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* DESKTOP VIEW (>= 1024px): Precision Ledger Table + Pagination */}
          <section className="hidden lg:block rounded-xl bg-white border border-[#D5DCE4] shadow-2xs overflow-hidden">
            <div className="overflow-x-auto max-h-[620px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-[#F6F8FB] border-b border-[#D5DCE4] text-[#5B6B7C]">
                  <tr>
                    <th className="px-4 py-3 font-bold">Tanggal &amp; No. Bukti</th>
                    <th className="px-4 py-3 font-bold">Uraian / Kategori &amp; Kegiatan</th>
                    <th className="px-4 py-3 font-bold">Kantong &amp; Akun</th>
                    <th className="px-4 py-3 font-bold">Jenis</th>
                    <th className="px-4 py-3 font-bold text-right">Nominal</th>
                    <th className="px-4 py-3 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D5DCE4]">
                  {cashbook.desktopPageItems.map((tx) => {
                    const isVoid = tx.status === 'void';
                    const hasReceipt = cashbook.receiptTxIds.has(tx.id);
                    const actTitle = tx.activityId ? activityMap.get(tx.activityId) : undefined;

                    return (
                      <tr
                        key={tx.id}
                        onClick={() => setDetailTx(tx)}
                        className={`transition-colors hover:bg-[#FAF8F3] cursor-pointer ${
                          isVoid ? 'opacity-55 bg-[#F2EFE9]/50' : ''
                        }`}
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <p className="font-mono font-semibold text-[#1C2421]">{tx.date}</p>
                          <p className="font-mono text-[11px] text-[#5B6B7C]">{tx.receiptNumber}</p>
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-[#1C2421] truncate">{tx.category}</span>
                            {hasReceipt && (
                              <Paperclip className="h-3.5 w-3.5 text-[#0F5C4C] shrink-0" aria-label="Ada nota" />
                            )}
                          </div>
                          {tx.notes && (
                            <p className="text-[11px] text-[#5B6B7C] truncate">{tx.notes}</p>
                          )}
                          {actTitle && (
                            <p className="text-[10px] text-[#7E5E22] font-medium truncate">
                              Kegiatan: {actTitle}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {tx.type === 'transfer' ? (
                            <span className="text-[#1C2421]">
                              {accountMap.get(tx.accountId) ?? '-'} →{' '}
                              {accountMap.get(tx.toAccountId ?? '') ?? '-'}
                            </span>
                          ) : (
                            <>
                              <p className="font-medium text-[#1C2421]">
                                {fundMap.get(tx.fundId) ?? '-'}
                              </p>
                              <p className="text-[11px] text-[#5B6B7C]">
                                {accountMap.get(tx.accountId) ?? '-'}
                              </p>
                            </>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {isVoid ? (
                            <span className="rounded bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-800">
                              VOID
                            </span>
                          ) : (
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                tx.type === 'income'
                                  ? 'bg-[#0F5C4C]/12 text-[#0F5C4C]'
                                  : tx.type === 'expense'
                                    ? 'bg-red-50 text-red-700'
                                    : 'bg-[#B68D40]/15 text-[#7E5E22]'
                              }`}
                            >
                              {tx.type === 'income'
                                ? 'Masuk'
                                : tx.type === 'expense'
                                  ? 'Keluar'
                                  : 'Mutasi'}
                            </span>
                          )}
                        </td>
                        <td
                          className={`px-4 py-3 whitespace-nowrap text-right font-bold tabular-nums ${
                            isVoid
                              ? 'line-through text-[#5B6B7C]'
                              : tx.type === 'income'
                                ? 'text-[#0F5C4C]'
                                : tx.type === 'expense'
                                  ? 'text-red-700'
                                  : 'text-[#7E5E22]'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                          {formatRupiah(tx.amount)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetailTx(tx);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1C2421] hover:bg-[#F2EFE9] cursor-pointer"
                          >
                            {!isVoid && !readOnly ? <Ban className="h-3 w-3 text-red-700" /> : null}
                            <span>Detail</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <CashbookPagination
              page={cashbook.safePage}
              pageSize={pageSize}
              totalItems={cashbook.aggregates.filteredCount}
              totalPages={cashbook.totalPages}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
            />
          </section>

          {/* MOBILE & TABLET PORTRAIT VIEW (< 1024px): Grouped by Date + Progressive Load More */}
          <section className="lg:hidden">
            <CashbookMobileList
              items={cashbook.mobileBatchItems}
              totalFilteredCount={cashbook.aggregates.filteredCount}
              fundMap={fundMap}
              accountMap={accountMap}
              receiptTxIds={cashbook.receiptTxIds}
              onSelectTransaction={(tx) => setDetailTx(tx)}
              onLoadMore={() => setMobileLimit((prev) => prev + 20)}
              onShowAll={() => setMobileLimit(cashbook.aggregates.filteredCount)}
            />
          </section>
        </>
      )}

      {/* Jejak Audit Terbaru */}
      <section className="rounded-xl bg-[#F2EFE9] border border-[#D5DCE4] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#1C2421] flex items-center gap-2">
          <History className="h-4 w-4 text-[#7E5E22]" aria-hidden="true" />
          <span>Jejak Audit Terbaru ({auditLogs.length})</span>
        </h3>
        <ul className="space-y-1.5 text-xs text-[#5B6B7C]">
          {auditLogs.map((log) => (
            <li
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white border border-[#D5DCE4] px-3 py-2"
            >
              <span className="text-[#1C2421]">{log.summary}</span>
              <span className="font-mono text-[10px] text-[#7E5E22]">
                {log.action} • {log.createdAt.slice(0, 16).replace('T', ' ')}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Lazy-Loaded Detail Modal */}
      <TransactionDetailModal
        transaction={detailTx}
        fundName={detailTx ? fundMap.get(detailTx.fundId) ?? '-' : '-'}
        accountName={detailTx ? accountMap.get(detailTx.accountId) ?? '-' : '-'}
        toAccountName={
          detailTx?.toAccountId ? accountMap.get(detailTx.toAccountId) ?? '-' : undefined
        }
        activityName={
          detailTx?.activityId ? activityMap.get(detailTx.activityId) : undefined
        }
        isMonthLocked={detailTx ? isPeriodLocked(detailTx.date.slice(0, 7), periodLocks) : false}
        readOnly={readOnly}
        onClose={() => setDetailTx(null)}
        onVoid={handleVoidTransaction}
      />
    </div>
  );
}
