import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import {
  Wallet,
  Landmark,
  TrendingUp,
  TrendingDown,
  CalendarHeart,
  ArrowRight,
  Scale,
} from 'lucide-react';
import { db } from '../db/database';
import {
  computeActivityRealization,
  computeLedgerSummary,
} from '../services/financeService';
import { formatRupiah } from '../theme/tokens';
import { PageHeader } from '../components/layout/PageHeader';
import { CashflowTrendCard } from '../components/dashboard/CashflowTrendCard';

export function HomePage() {
  const funds = useLiveQuery(() => db.funds.orderBy('sortOrder').toArray(), [], []);
  const accounts = useLiveQuery(() => db.accounts.orderBy('sortOrder').toArray(), [], []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], []);
  const activities = useLiveQuery(() => db.activities.toArray(), [], []);
  const profiles = useLiveQuery(() => db.mosqueProfile.toArray(), [], []);
  const mediaFiles = useLiveQuery(() => db.mediaFiles.where('kind').equals('logo').toArray(), [], []);

  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const activeFunds = funds.filter((f) => !f.deletedAt);
  const activeAccounts = accounts.filter((a) => !a.deletedAt);
  const profile = profiles.find((p) => !p.deletedAt);
  const logoMedia = mediaFiles.find((m) => !m.deletedAt);
  const activeEvents = activities.filter(
    (a) => !a.deletedAt && a.type === 'event' && (a.status === 'planned' || a.status === 'ongoing'),
  );

  const summary = computeLedgerSummary(transactions, activeFunds, activeAccounts, currentMonthKey);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Ringkasan Keuangan & Amanah"
        title="Dashboard Mosque Peace"
        description="Pantau total saldo gabungan, posisi kas per kantong dana & akun, arus kas bulan berjalan, serta progres event khusus masjid."
      />

      {/* Total Saldo Gabungan + Ringkasan Bulan Berjalan */}
      <section className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <article className="lg:col-span-2 rounded-xl bg-[#1565C0] text-white p-5 sm:p-6 shadow-xs border border-[#1976D2]/50 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F6F8FB]/80">
              Total Saldo Gabungan Masjid
            </p>
            <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums tracking-tight">
              {formatRupiah(summary.totalBalance)}
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs text-[#F6F8FB]/85">
            <span>Periode berjalan: {currentMonthKey}</span>
            <Link
              to="/transaksi"
              className="inline-flex items-center gap-1 font-semibold text-[#F6F8FB] hover:underline"
            >
              <span>Buka Buku Kas</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>

        <article className="rounded-xl bg-white border border-[#D5DCE4] p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B6B7C]">Pemasukan Bulan Ini</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1565C0]/10 text-[#1565C0]">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-xl font-bold text-[#1565C0] tabular-nums">
            {formatRupiah(summary.monthIncome)}
          </p>
          <p className="mt-1 text-[11px] text-[#5B6B7C]">Tidak termasuk mutasi antar-akun</p>
        </article>

        <article className="rounded-xl bg-white border border-[#D5DCE4] p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B6B7C]">Pengeluaran Bulan Ini</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1976D2]/15 text-[#1565C0]">
              <TrendingDown className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-xl font-bold text-[#1E293B] tabular-nums">
            {formatRupiah(summary.monthExpense)}
          </p>
          <p className="mt-1 text-[11px] text-[#5B6B7C] flex items-center gap-1 tabular-nums">
            <Scale className="h-3 w-3 text-[#1565C0]" aria-hidden="true" />
            <span>Surplus/Defisit: {formatRupiah(summary.monthNet)}</span>
          </p>
        </article>
      </section>

      {/* Tren Pemasukan & Pengeluaran (Interactive Chart + Export PNG) */}
      <CashflowTrendCard
        transactions={transactions}
        funds={activeFunds}
        profile={profile}
        logoMedia={logoMedia}
      />

      {/* Rincian per Kantong Dana */}
      <section aria-labelledby="heading-kantong-dana" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 id="heading-kantong-dana" className="text-sm font-semibold text-[#1E293B]">
            Saldo per Kantong Dana
          </h3>
          <Link to="/dana" className="text-xs font-semibold text-[#1565C0] hover:underline">
            Lihat Rincian
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {activeFunds.map((fund) => (
            <article
              key={fund.id}
              className="rounded-xl bg-white border border-[#D5DCE4] p-4 shadow-2xs flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1565C0]/10 text-[#1565C0]">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </div>
                <span className="rounded-full bg-[#ECEFF4] border border-[#D5DCE4] px-2.5 py-0.5 text-[11px] font-medium text-[#1565C0]">
                  {fund.code}
                </span>
              </div>
              <div className="mt-3">
                <h4 className="text-sm font-semibold text-[#1E293B]">{fund.name}</h4>
                <p className="mt-1 text-lg font-bold text-[#1565C0] tabular-nums">
                  {formatRupiah(summary.fundBalances[fund.id] ?? 0)}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Posisi Kas per Akun & Progres Event Khusus */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <article className="rounded-xl bg-[#ECEFF4] border border-[#D5DCE4] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#1E293B] flex items-center gap-2">
              <Landmark className="h-4 w-4 text-[#1565C0]" aria-hidden="true" />
              <span>Posisi Kas per Akun</span>
            </h3>
            <span className="text-[11px] text-[#5B6B7C]">Tunai • Bank • QRIS</span>
          </div>
          <ul className="space-y-2">
            {activeAccounts.map((acc) => (
              <li
                key={acc.id}
                className="flex items-center justify-between rounded-xl bg-white border border-[#D5DCE4] px-3.5 py-2.5 text-sm"
              >
                <span className="font-medium text-[#1E293B]">{acc.name}</span>
                <span className="font-bold text-[#1565C0] tabular-nums">
                  {formatRupiah(summary.accountBalances[acc.id] ?? 0)}
                </span>
              </li>
            ))}
          </ul>
        </article>

        <article className="rounded-xl bg-[#ECEFF4] border border-[#D5DCE4] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#1E293B] flex items-center gap-2">
              <CalendarHeart className="h-4 w-4 text-[#1565C0]" aria-hidden="true" />
              <span>Progres Event Khusus Aktif</span>
            </h3>
            <Link to="/kegiatan" className="text-xs font-semibold text-[#1565C0] hover:underline">
              Kelola Kegiatan
            </Link>
          </div>

          {activeEvents.length === 0 ? (
            <div className="rounded-xl bg-white border border-[#D5DCE4] p-4 text-xs text-[#5B6B7C]">
              Belum ada event khusus aktif. Tambahkan event seperti Ramadhan, Qurban, atau Renovasi di menu Kegiatan &amp; RAB.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeEvents.slice(0, 4).map((ev) => {
                const real = computeActivityRealization(ev.id, ev.budgetTarget, transactions);
                const barWidth = Math.min(100, real.absorptionPercent);
                return (
                  <div
                    key={ev.id}
                    className="rounded-xl bg-white border border-[#D5DCE4] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#1E293B] truncate">{ev.title}</p>
                      <span className="text-xs font-bold text-[#1565C0] tabular-nums">
                        {real.absorptionPercent}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#ECEFF4] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1565C0] transition-all"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-[#5B6B7C] tabular-nums">
                      <span>Realisasi: {formatRupiah(real.expenseTotal)}</span>
                      <span>Target RAB: {formatRupiah(ev.budgetTarget)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>
      </section>
    </div>
  );
}
