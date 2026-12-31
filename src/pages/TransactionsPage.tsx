import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSearchParams } from 'react-router-dom';
import {
  Lock,
  Unlock,
  Ban,
  CheckCircle2,
  AlertCircle,
  ArrowLeftRight,
  TrendingUp,
  TrendingDown,
  Receipt,
  History,
} from 'lucide-react';
import { db } from '../db/database';
import {
  createTransaction,
  isPeriodLocked,
  togglePeriodLock,
  voidTransaction,
} from '../services/financeService';
import { saveMediaFile, softDeleteMediaFile } from '../services/mediaService';
import type { Transaction, TransactionType } from '../types/domain';
import { formatRupiah } from '../theme/tokens';
import { PageHeader } from '../components/layout/PageHeader';
import { RupiahInput } from '../components/common/RupiahInput';
import { MediaAttachmentPicker } from '../components/common/MediaAttachmentPicker';
import { MediaThumbnail } from '../components/common/MediaThumbnail';

interface TransactionsPageProps {
  quickRecordMode?: boolean;
}

export function TransactionsPage({ quickRecordMode = false }: TransactionsPageProps) {
  const [searchParams] = useSearchParams();
  const today = new Date().toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);

  const funds = useLiveQuery(() => db.funds.orderBy('sortOrder').toArray(), [], []);
  const accounts = useLiveQuery(() => db.accounts.orderBy('sortOrder').toArray(), [], []);
  const activities = useLiveQuery(() => db.activities.toArray(), [], []);
  const transactions = useLiveQuery(
    () => db.transactions.orderBy('date').reverse().toArray(),
    [],
    [],
  );
  const periodLocks = useLiveQuery(() => db.periodLocks.toArray(), [], []);
  const receiptMedia = useLiveQuery(
    () => db.mediaFiles.where('kind').equals('receipt').toArray(),
    [],
    [],
  );
  const auditLogs = useLiveQuery(
    () => db.auditLogs.orderBy('createdAt').reverse().limit(15).toArray(),
    [],
    [],
  );

  const activeFunds = useMemo(() => funds.filter((f) => !f.deletedAt), [funds]);
  const activeAccounts = useMemo(() => accounts.filter((a) => !a.deletedAt), [accounts]);
  const activeActivities = useMemo(() => activities.filter((a) => !a.deletedAt), [activities]);
  const activeReceipts = useMemo(() => receiptMedia.filter((m) => !m.deletedAt), [receiptMedia]);

  // Form state
  const paramType = searchParams.get('type');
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

  // Filter & Period Lock state
  const [filterMonth, setFilterMonth] = useState(currentMonth);
  const [showVoided, setShowVoided] = useState(true);
  const [voidTarget, setVoidTarget] = useState<Transaction | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (paramType === 'income' || paramType === 'expense' || paramType === 'transfer') {
      setTxType(paramType);
    }
  }, [paramType]);

  useEffect(() => {
    if (!fundId && activeFunds[0]) setFundId(activeFunds[0].id);
    if (!accountId && activeAccounts[0]) setAccountId(activeAccounts[0].id);
    if (!toAccountId && activeAccounts[1]) setToAccountId(activeAccounts[1].id);
  }, [activeFunds, activeAccounts, fundId, accountId, toAccountId]);

  const formMonthKey = date.slice(0, 7);
  const isFormMonthLocked = isPeriodLocked(formMonthKey, periodLocks);
  const isFilterMonthLocked = isPeriodLocked(filterMonth, periodLocks);

  const fundMap = useMemo(
    () => new Map(activeFunds.map((f) => [f.id, f.name])),
    [activeFunds],
  );
  const accountMap = useMemo(
    () => new Map(activeAccounts.map((a) => [a.id, a.name])),
    [activeAccounts],
  );

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (tx.deletedAt) return false;
      if (!showVoided && tx.status === 'void') return false;
      if (filterMonth && !tx.date.startsWith(filterMonth)) return false;
      return true;
    });
  }, [transactions, showVoided, filterMonth]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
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

  async function handleConfirmVoid(e: FormEvent) {
    e.preventDefault();
    if (!voidTarget) return;
    setActionError(null);
    try {
      await voidTransaction(voidTarget.id, voidReason, picName || 'Bendahara DKM');
      setVoidTarget(null);
      setVoidReason('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal membatalkan transaksi.');
    }
  }

  async function handleToggleLock() {
    setActionError(null);
    try {
      await togglePeriodLock(filterMonth, picName || 'Bendahara DKM');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mengubah kunci periode.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={quickRecordMode ? 'Catat Cepat • Buku Kas' : 'Keuangan Masjid yang Amanah'}
        title={quickRecordMode ? 'Catat Transaksi Cepat' : 'Buku Kas, Mutasi & Audit'}
        description="Catat pemasukan, pengeluaran, dan mutasi antar-akun tanpa double counting. Transaksi tidak pernah dihapus permanen (gunakan Batalkan / Void)."
      />

      {/* Form Catat Transaksi */}
      <section className="rounded-2xl bg-white border border-[#E3DDD0] p-5 sm:p-6 shadow-2xs space-y-5">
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
                    : 'bg-[#F2EFE9] text-[#1C2421] border border-[#E3DDD0] hover:bg-[#FAF8F3]'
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
                className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421] focus:border-[#0F5C4C] focus:outline-none"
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
                className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421] focus:border-[#0F5C4C] focus:outline-none"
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
                  className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421] focus:border-[#0F5C4C] focus:outline-none"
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
                className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421] focus:border-[#0F5C4C] focus:outline-none"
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
                  className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421] focus:border-[#0F5C4C] focus:outline-none"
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
                  className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421] focus:border-[#0F5C4C] focus:outline-none"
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
                className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421] focus:border-[#0F5C4C] focus:outline-none"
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
                className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421] focus:border-[#0F5C4C] focus:outline-none"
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
              className="w-full rounded-xl border border-[#E3DDD0] bg-white px-3.5 py-2.5 text-sm text-[#1C2421] focus:border-[#0F5C4C] focus:outline-none"
            />
          </div>

          <div className="rounded-xl bg-[#FAF8F3] border border-[#E3DDD0] p-4 space-y-2">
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
              className="rounded-xl bg-[#0F5C4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B493C] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </section>

      {/* Kontrol Periode & Filter Riwayat */}
      <section className="rounded-2xl bg-[#F2EFE9] border border-[#E3DDD0] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="filter-month" className="block text-[11px] font-semibold text-[#53605B]">
              Periode Bulan
            </label>
            <input
              id="filter-month"
              type="month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="mt-1 rounded-xl border border-[#E3DDD0] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C2421]"
            />
          </div>

          <label className="mt-4 inline-flex items-center gap-2 text-xs text-[#1C2421] cursor-pointer">
            <input
              type="checkbox"
              checked={showVoided}
              onChange={(e) => setShowVoided(e.target.checked)}
              className="rounded border-[#E3DDD0] text-[#0F5C4C]"
            />
            <span>Tampilkan transaksi void</span>
          </label>
        </div>

        <button
          type="button"
          onClick={handleToggleLock}
          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
            isFilterMonthLocked
              ? 'bg-amber-100 border-amber-300 text-amber-900 hover:bg-amber-200'
              : 'bg-white border-[#B68D40]/60 text-[#0F5C4C] hover:bg-[#FAF8F3]'
          }`}
        >
          {isFilterMonthLocked ? (
            <>
              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Buka Kunci Bulan {filterMonth}</span>
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5 text-[#7E5E22]" aria-hidden="true" />
              <span>Kunci Bulan {filterMonth}</span>
            </>
          )}
        </button>
      </section>

      {actionError && (
        <div role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Dialog Void Transaksi */}
      {voidTarget && (
        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#1C2421]">
            Batalkan (Void) Transaksi {voidTarget.receiptNumber}
          </h3>
          <p className="text-xs text-[#53605B]">
            Transaksi {voidTarget.category} sebesar{' '}
            <strong className="tabular-nums">{formatRupiah(voidTarget.amount)}</strong> akan ditandai{' '}
            <code>void</code> dan dikeluarkan dari saldo, namun tetap tercatat di riwayat &amp; log audit.
          </p>
          <form onSubmit={handleConfirmVoid} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Alasan pembatalan wajib diisi..."
              required
              className="flex-1 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs text-[#1C2421]"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-xl bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
              >
                Konfirmasi Void
              </button>
              <button
                type="button"
                onClick={() => {
                  setVoidTarget(null);
                  setVoidReason('');
                }}
                className="rounded-xl bg-white border border-[#E3DDD0] px-4 py-2 text-xs font-semibold text-[#1C2421] cursor-pointer"
              >
                Batal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Riwayat Transaksi */}
      <section className="rounded-2xl bg-white border border-[#E3DDD0] p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-semibold text-[#1C2421]">
          Riwayat Transaksi ({filteredTransactions.length})
        </h3>

        {filteredTransactions.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#53605B]">
            Belum ada transaksi pada periode {filterMonth}.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredTransactions.map((tx) => {
              const isVoid = tx.status === 'void';
              const txReceipts = activeReceipts.filter((m) => m.linkedEntityId === tx.id);
              const txMonthLocked = isPeriodLocked(tx.date.slice(0, 7), periodLocks);

              return (
                <article
                  key={tx.id}
                  className={`rounded-xl border p-4 transition-opacity ${
                    isVoid
                      ? 'bg-[#F2EFE9]/70 border-[#E3DDD0] opacity-65'
                      : 'bg-[#FAF8F3] border-[#E3DDD0]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono text-[#53605B]">{tx.date}</span>
                        <span className="rounded-md bg-white border border-[#E3DDD0] px-2 py-0.5 text-[11px] font-semibold text-[#7E5E22]">
                          {tx.type === 'income'
                            ? 'Pemasukan'
                            : tx.type === 'expense'
                              ? 'Pengeluaran'
                              : 'Mutasi'}
                        </span>
                        {isVoid && (
                          <span className="rounded-md bg-red-100 border border-red-200 px-2 py-0.5 text-[11px] font-bold text-red-800">
                            VOID
                          </span>
                        )}
                        <span className="text-[11px] font-mono text-[#53605B]">
                          {tx.receiptNumber}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-[#1C2421]">{tx.category}</p>
                      <p className="text-xs text-[#53605B]">
                        {tx.type === 'transfer'
                          ? `${accountMap.get(tx.accountId) ?? '-'} → ${accountMap.get(tx.toAccountId ?? '') ?? '-'}`
                          : `${fundMap.get(tx.fundId) ?? '-'} • ${accountMap.get(tx.accountId) ?? '-'}`}
                        {' • PIC: '}
                        {tx.picName}
                      </p>
                      {tx.notes && <p className="text-xs text-[#53605B] italic">{tx.notes}</p>}
                      {isVoid && tx.voidReason && (
                        <p className="text-xs text-red-700 font-medium">
                          Alasan void: {tx.voidReason}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <span
                        className={`text-base font-bold tabular-nums ${
                          isVoid
                            ? 'line-through text-[#53605B]'
                            : tx.type === 'income'
                              ? 'text-[#0F5C4C]'
                              : tx.type === 'expense'
                                ? 'text-red-700'
                                : 'text-[#7E5E22]'
                        }`}
                      >
                        {tx.type === 'expense' ? '-' : tx.type === 'income' ? '+' : ''}
                        {formatRupiah(tx.amount)}
                      </span>

                      {!isVoid && (
                        <button
                          type="button"
                          disabled={txMonthLocked}
                          onClick={() => {
                            setActionError(null);
                            setVoidTarget(tx);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E3DDD0] bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                        >
                          <Ban className="h-3 w-3" aria-hidden="true" />
                          <span>Void</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {txReceipts.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {txReceipts.map((media) => (
                        <MediaThumbnail
                          key={media.id}
                          media={media}
                          compact
                          onRemove={(id) => void softDeleteMediaFile(id, picName)}
                        />
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Log Audit Terbaru */}
      <section className="rounded-2xl bg-[#F2EFE9] border border-[#E3DDD0] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#1C2421] flex items-center gap-2">
          <History className="h-4 w-4 text-[#7E5E22]" aria-hidden="true" />
          <span>Jejak Audit Terbaru ({auditLogs.length})</span>
        </h3>
        <ul className="space-y-1.5 text-xs text-[#53605B]">
          {auditLogs.map((log) => (
            <li
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white border border-[#E3DDD0] px-3 py-2"
            >
              <span className="text-[#1C2421]">{log.summary}</span>
              <span className="font-mono text-[10px] text-[#7E5E22]">
                {log.action} • {log.createdAt.slice(0, 16).replace('T', ' ')}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
