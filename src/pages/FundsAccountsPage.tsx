import { useLiveQuery } from 'dexie-react-hooks';
import { Wallet, Landmark } from 'lucide-react';
import { db } from '../db/database';
import { computeLedgerSummary } from '../services/financeService';
import { formatRupiah } from '../theme/tokens';
import { PageHeader } from '../components/layout/PageHeader';

export function FundsAccountsPage() {
  const funds = useLiveQuery(() => db.funds.orderBy('sortOrder').toArray(), [], []);
  const accounts = useLiveQuery(() => db.accounts.orderBy('sortOrder').toArray(), [], []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], []);

  const activeFunds = funds.filter((f) => !f.deletedAt);
  const activeAccounts = accounts.filter((a) => !a.deletedAt);
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const summary = computeLedgerSummary(transactions, activeFunds, activeAccounts, currentMonthKey);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Data & Posisi Saldo"
        title="Kantong Dana & Akun Kas"
        description="Saldo dihitung otomatis dari transaksi berstatus posted (tidak termasuk transaksi void dan mutasi antar-akun pada total pemasukan/pengeluaran)."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl bg-white border border-[#D5DCE4] p-5 shadow-2xs space-y-3">
          <h3 className="text-sm font-semibold text-[#1E293B] flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#1565C0]" aria-hidden="true" />
            Kantong Dana
          </h3>
          <div className="space-y-2.5">
            {activeFunds.map((fund) => (
              <div
                key={fund.id}
                className="rounded-xl bg-[#F6F8FB] border border-[#D5DCE4] p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1E293B]">{fund.name}</p>
                  {fund.description && (
                    <p className="mt-0.5 text-xs text-[#5B6B7C]">{fund.description}</p>
                  )}
                </div>
                <span className="shrink-0 text-sm font-bold text-[#1565C0] tabular-nums">
                  {formatRupiah(summary.fundBalances[fund.id] ?? 0)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl bg-white border border-[#D5DCE4] p-5 shadow-2xs space-y-3">
          <h3 className="text-sm font-semibold text-[#1E293B] flex items-center gap-2">
            <Landmark className="h-4 w-4 text-[#1565C0]" aria-hidden="true" />
            Akun Kas
          </h3>
          <div className="space-y-2.5">
            {activeAccounts.map((acc) => (
              <div
                key={acc.id}
                className="rounded-xl bg-[#F6F8FB] border border-[#D5DCE4] p-3.5 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[#1E293B]">{acc.name}</p>
                  <p className="mt-0.5 text-xs text-[#1565C0] uppercase tracking-wide">
                    Tipe: {acc.type}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-bold text-[#1565C0] tabular-nums">
                  {formatRupiah(summary.accountBalances[acc.id] ?? 0)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
