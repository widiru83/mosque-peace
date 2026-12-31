import { formatRupiah } from '../theme/tokens';
import type {
  Account,
  Activity,
  CommitteeMember,
  Fund,
  MediaFile,
  MosqueProfile,
  Transaction,
} from '../types/domain';
import { computeActivityRealization } from './financeService';

export type ReportPreset = 'weekly_jumat' | 'monthly' | 'event' | 'custom';

export interface ReportFilterOptions {
  preset: ReportPreset;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  fundId: string; // 'all' or specific fund id
  eventId?: string; // when preset === 'event'
}

export interface FundReportRow {
  fundId: string;
  fundName: string;
  openingBalance: number;
  income: number;
  expense: number;
  closingBalance: number;
}

export interface AccountReportRow {
  accountId: string;
  accountName: string;
  accountType: Account['type'];
  balance: number;
}

export interface CategorySummaryRow {
  label: string;
  income: number;
  expense: number;
}

export interface EventProgressRow {
  id: string;
  title: string;
  category: string;
  status: string;
  budgetTarget: number;
  expenseTotal: number;
  incomeTotal: number;
  absorptionPercent: number;
}

export interface ReportDataset {
  periodLabel: string;
  startDate: string;
  endDate: string;
  fundFilterLabel: string;
  isAllFunds: boolean;
  openingBalance: number;
  totalIncome: number;
  totalExpense: number;
  closingBalance: number;
  fundRows: FundReportRow[];
  accountRows: AccountReportRow[];
  cashTotal: number;
  nonCashTotal: number; // Bank + QRIS
  categoryRows: CategorySummaryRow[];
  periodTransactions: Transaction[];
  eventRows: EventProgressRow[];
  receiptMediaCount: number;
  activityMedia: MediaFile[];
  signers: CommitteeMember[];
}

export function getLatestJumatKamisRange(anchorIsoDate?: string): {
  startDate: string;
  endDate: string;
} {
  const base = anchorIsoDate ? new Date(`${anchorIsoDate}T00:00:00Z`) : new Date();
  const utcDay = base.getUTCDay(); // 5 = Friday
  const daysSinceFriday = (utcDay - 5 + 7) % 7;

  const friday = new Date(base);
  friday.setUTCDate(base.getUTCDate() - daysSinceFriday);

  const thursday = new Date(friday);
  thursday.setUTCDate(friday.getUTCDate() + 6);

  return {
    startDate: friday.toISOString().slice(0, 10),
    endDate: thursday.toISOString().slice(0, 10),
  };
}

export function getMonthRange(monthKey: string): { startDate: string; endDate: string } {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr) || new Date().getUTCFullYear();
  const month = Number(mStr) || new Date().getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    startDate: `${year}-${pad(month)}-01`,
    endDate: `${year}-${pad(month)}-${pad(lastDay)}`,
  };
}

export function buildReportDataset(params: {
  options: ReportFilterOptions;
  funds: Fund[];
  accounts: Account[];
  transactions: Transaction[];
  activities: Activity[];
  mediaFiles: MediaFile[];
  members: CommitteeMember[];
}): ReportDataset {
  const { options, funds, accounts, transactions, activities, mediaFiles, members } = params;
  const activeFunds = funds.filter((f) => !f.deletedAt);
  const activeAccounts = accounts.filter((a) => !a.deletedAt);
  const isAllFunds = options.fundId === 'all';
  const selectedFund = activeFunds.find((f) => f.id === options.fundId);

  const validTxs = transactions.filter((t) => !t.deletedAt && t.status !== 'void');
  const fundMatches = (tx: Transaction) => (isAllFunds ? true : tx.fundId === options.fundId);
  const eventMatches = (tx: Transaction) =>
    options.preset === 'event' && options.eventId ? tx.activityId === options.eventId : true;

  // Opening balance: all matching transactions strictly before startDate
  const openingByFund: Record<string, number> = {};
  const incomeByFund: Record<string, number> = {};
  const expenseByFund: Record<string, number> = {};
  for (const f of activeFunds) {
    openingByFund[f.id] = 0;
    incomeByFund[f.id] = 0;
    expenseByFund[f.id] = 0;
  }

  const accountBalance: Record<string, number> = {};
  for (const a of activeAccounts) {
    accountBalance[a.id] = 0;
  }

  const periodTransactions: Transaction[] = [];
  const categoryMap = new Map<string, { income: number; expense: number }>();

  for (const tx of validTxs) {
    const amount = Math.trunc(tx.amount);

    // Account balances as of endDate (all funds, or filtered fund for income/expense; transfers apply when all funds)
    if (tx.date <= options.endDate) {
      if (tx.type === 'income' && fundMatches(tx) && eventMatches(tx)) {
        accountBalance[tx.accountId] = (accountBalance[tx.accountId] ?? 0) + amount;
      } else if (tx.type === 'expense' && fundMatches(tx) && eventMatches(tx)) {
        accountBalance[tx.accountId] = (accountBalance[tx.accountId] ?? 0) - amount;
      } else if (tx.type === 'transfer' && isAllFunds && options.preset !== 'event') {
        accountBalance[tx.accountId] = (accountBalance[tx.accountId] ?? 0) - amount;
        if (tx.toAccountId) {
          accountBalance[tx.toAccountId] = (accountBalance[tx.toAccountId] ?? 0) + amount;
        }
      }
    }

    if (!fundMatches(tx) || !eventMatches(tx)) continue;

    if (tx.date < options.startDate) {
      if (tx.type === 'income') {
        openingByFund[tx.fundId] = (openingByFund[tx.fundId] ?? 0) + amount;
      } else if (tx.type === 'expense') {
        openingByFund[tx.fundId] = (openingByFund[tx.fundId] ?? 0) - amount;
      }
    } else if (tx.date <= options.endDate) {
      periodTransactions.push(tx);

      if (tx.type === 'income') {
        incomeByFund[tx.fundId] = (incomeByFund[tx.fundId] ?? 0) + amount;
        const curr = categoryMap.get(tx.category) ?? { income: 0, expense: 0 };
        curr.income += amount;
        categoryMap.set(tx.category, curr);
      } else if (tx.type === 'expense') {
        expenseByFund[tx.fundId] = (expenseByFund[tx.fundId] ?? 0) - amount * -1;
        const curr = categoryMap.get(tx.category) ?? { income: 0, expense: 0 };
        curr.expense += amount;
        categoryMap.set(tx.category, curr);
      }
    }
  }

  periodTransactions.sort((a, b) => a.date.localeCompare(b.date));

  const targetFunds = isAllFunds ? activeFunds : selectedFund ? [selectedFund] : [];
  const fundRows: FundReportRow[] = targetFunds.map((f) => {
    const opening = openingByFund[f.id] ?? 0;
    const income = incomeByFund[f.id] ?? 0;
    const expense = expenseByFund[f.id] ?? 0;
    return {
      fundId: f.id,
      fundName: f.name,
      openingBalance: opening,
      income,
      expense,
      closingBalance: opening + income - expense,
    };
  });

  const openingBalance = fundRows.reduce((s, r) => s + r.openingBalance, 0);
  const totalIncome = fundRows.reduce((s, r) => s + r.income, 0);
  const totalExpense = fundRows.reduce((s, r) => s + r.expense, 0);
  const closingBalance = openingBalance + totalIncome - totalExpense;

  const accountRows: AccountReportRow[] = activeAccounts.map((a) => ({
    accountId: a.id,
    accountName: a.name,
    accountType: a.type,
    balance: accountBalance[a.id] ?? 0,
  }));

  const cashTotal = accountRows
    .filter((a) => a.accountType === 'cash')
    .reduce((s, a) => s + a.balance, 0);
  const nonCashTotal = accountRows
    .filter((a) => a.accountType !== 'cash')
    .reduce((s, a) => s + a.balance, 0);

  const categoryRows: CategorySummaryRow[] = Array.from(categoryMap.entries()).map(
    ([label, vals]) => ({
      label,
      income: vals.income,
      expense: vals.expense,
    }),
  );

  const activeEvents = activities.filter(
    (a) =>
      !a.deletedAt &&
      a.type === 'event' &&
      (options.preset === 'event' && options.eventId ? a.id === options.eventId : true),
  );
  const eventRows: EventProgressRow[] = activeEvents.map((ev) => {
    const real = computeActivityRealization(ev.id, ev.budgetTarget, validTxs);
    return {
      id: ev.id,
      title: ev.title,
      category: ev.category,
      status: ev.status,
      budgetTarget: ev.budgetTarget,
      expenseTotal: real.expenseTotal,
      incomeTotal: real.incomeTotal,
      absorptionPercent: real.absorptionPercent,
    };
  });

  const periodTxIds = new Set(periodTransactions.map((t) => t.id));
  const activeMedia = mediaFiles.filter((m) => !m.deletedAt);
  const receiptMediaCount = activeMedia.filter(
    (m) => m.kind === 'receipt' && periodTxIds.has(m.linkedEntityId),
  ).length;

  const relatedActivityIds = new Set(
    activities
      .filter((a) => {
        if (a.deletedAt) return false;
        if (options.preset === 'event' && options.eventId) return a.id === options.eventId;
        return a.startDate >= options.startDate && a.startDate <= options.endDate;
      })
      .map((a) => a.id),
  );
  const activityMedia = activeMedia.filter(
    (m) =>
      m.kind === 'activity' &&
      (relatedActivityIds.size === 0 || relatedActivityIds.has(m.linkedEntityId)),
  );

  const signers = members
    .filter((m) => !m.deletedAt && m.isActive && (m.isSigner ?? true))
    .sort((a, b) => a.signatureOrder - b.signatureOrder);

  const selectedEvent = activeEvents.find((e) => e.id === options.eventId);
  const periodLabel =
    options.preset === 'weekly_jumat'
      ? `Pekanan Jumat (${options.startDate} s.d. ${options.endDate})`
      : options.preset === 'monthly'
        ? `Bulanan (${options.startDate.slice(0, 7)})`
        : options.preset === 'event' && selectedEvent
          ? `Event: ${selectedEvent.title} (${options.startDate} s.d. ${options.endDate})`
          : `${options.startDate} s.d. ${options.endDate}`;

  return {
    periodLabel,
    startDate: options.startDate,
    endDate: options.endDate,
    fundFilterLabel: isAllFunds ? 'Semua Kantong Dana' : selectedFund?.name ?? 'Kantong Dana',
    isAllFunds,
    openingBalance,
    totalIncome,
    totalExpense,
    closingBalance,
    fundRows,
    accountRows,
    cashTotal,
    nonCashTotal,
    categoryRows,
    periodTransactions,
    eventRows,
    receiptMediaCount,
    activityMedia,
    signers,
  };
}

export function generateWhatsAppReportText(params: {
  profile?: MosqueProfile;
  dataset: ReportDataset;
  includePaymentInfo: boolean;
}): string {
  const { profile, dataset, includePaymentInfo } = params;
  const mosqueName = profile?.name ?? 'Masjid';
  const lines: string[] = [];

  lines.push(`*LAPORAN KEUANGAN ${mosqueName.toUpperCase()}*`);
  lines.push(`Periode: ${dataset.periodLabel}`);
  lines.push(`Kantong Dana: ${dataset.fundFilterLabel}`);
  lines.push('');

  lines.push('*RINGKASAN SALDO*');
  lines.push(`• Saldo Awal: ${formatRupiah(dataset.openingBalance)}`);
  lines.push(`• Total Pemasukan: ${formatRupiah(dataset.totalIncome)}`);
  lines.push(`• Total Pengeluaran: ${formatRupiah(dataset.totalExpense)}`);
  lines.push(`• *Saldo Akhir: ${formatRupiah(dataset.closingBalance)}*`);

  if (dataset.isAllFunds && dataset.fundRows.length > 0) {
    lines.push('');
    lines.push('*RINCIAN PER KANTONG DANA*');
    for (const f of dataset.fundRows) {
      lines.push(
        `• ${f.fundName}: ${formatRupiah(f.closingBalance)} (Masuk ${formatRupiah(f.income)} | Keluar ${formatRupiah(f.expense)})`,
      );
    }
  }

  lines.push('');
  lines.push('*POSISI KAS*');
  lines.push(`• Kas Tunai: ${formatRupiah(dataset.cashTotal)}`);
  lines.push(`• Bank & QRIS: ${formatRupiah(dataset.nonCashTotal)}`);

  if (dataset.categoryRows.length > 0) {
    lines.push('');
    lines.push('*RINCIAN KATEGORI / KEGIATAN*');
    for (const cat of dataset.categoryRows.slice(0, 10)) {
      const parts: string[] = [];
      if (cat.income > 0) parts.push(`+${formatRupiah(cat.income)}`);
      if (cat.expense > 0) parts.push(`-${formatRupiah(cat.expense)}`);
      lines.push(`• ${cat.label}: ${parts.join(' / ')}`);
    }
  }

  lines.push('');
  lines.push(
    `Lampiran Dokumentasi: ${dataset.activityMedia.length} foto kegiatan, ${dataset.receiptMediaCount} bukti/nota transaksi.`,
  );

  if (includePaymentInfo && (profile?.bankAccountInfo || profile?.qrisInfo)) {
    lines.push('');
    lines.push('*SALURAN INFAQ RESMI*');
    if (profile.bankAccountInfo) lines.push(`• Rekening: ${profile.bankAccountInfo}`);
    if (profile.qrisInfo) lines.push(`• QRIS: ${profile.qrisInfo}`);
  }

  if (dataset.signers.length > 0) {
    lines.push('');
    lines.push('Mengetahui,');
    for (const s of dataset.signers) {
      lines.push(`• ${s.role}: *${s.name}*`);
    }
  }

  lines.push('');
  lines.push('_Jazakumullahu khairan katsiran atas amanah & dukungan jamaah._');

  return lines.join('\n');
}
