import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import type { Activity, Transaction, TransactionType } from '../types/domain';
import { addDaysIso, toIsoDate } from '../utils/calendarRecurrence';

export type CashbookPeriodPreset = 'month' | 'last3months' | 'year' | 'all' | 'custom';
export type CashbookSortOrder = 'newest' | 'oldest' | 'amount_desc';

export interface CashbookFilterState {
  preset: CashbookPeriodPreset;
  monthKey: string; // YYYY-MM (used when preset === 'month')
  customStart: string; // YYYY-MM-DD
  customEnd: string; // YYYY-MM-DD
  search: string;
  fundId: string; // 'all' | id
  type: 'all' | TransactionType;
  accountId: string; // 'all' | id
  activityId: string; // 'all' | id
  sort: CashbookSortOrder;
  showVoided: boolean;
}

export interface CashbookAggregates {
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
  activeCount: number;
  transferCount: number;
  filteredCount: number;
}

export interface CashbookQueryResult {
  aggregates: CashbookAggregates;
  filteredItems: Transaction[];
  desktopPageItems: Transaction[];
  mobileBatchItems: Transaction[];
  totalPages: number;
  safePage: number;
  rangeStart: string | null;
  rangeEnd: string | null;
}

export function resolvePeriodRange(
  preset: CashbookPeriodPreset,
  monthKey: string,
  customStart: string,
  customEnd: string,
  todayIso = toIsoDate(new Date()),
): { rangeStart: string | null; rangeEnd: string | null } {
  if (preset === 'all') {
    return { rangeStart: null, rangeEnd: null };
  }
  if (preset === 'custom') {
    return {
      rangeStart: customStart || null,
      rangeEnd: customEnd || null,
    };
  }
  if (preset === 'year') {
    const year = monthKey.slice(0, 4) || todayIso.slice(0, 4);
    return { rangeStart: `${year}-01-01`, rangeEnd: `${year}-12-31` };
  }
  if (preset === 'last3months') {
    const start = addDaysIso(todayIso, -90);
    return { rangeStart: start, rangeEnd: todayIso };
  }
  // 'month'
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || Number(todayIso.slice(0, 4));
  const m = Number(mStr) || Number(todayIso.slice(5, 7));
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    rangeStart: `${y}-${pad(m)}-01`,
    rangeEnd: `${y}-${pad(m)}-${pad(lastDay)}`,
  };
}

/**
 * Pure computation engine separating full-dataset aggregates from paginated slices.
 * Designed for 1,000+ transactions with O(n) single-pass filtering & aggregation.
 */
export function computeCashbookQuery(params: {
  transactions: Transaction[];
  activities: Activity[];
  filters: CashbookFilterState;
  page: number;
  pageSize: number;
  mobileLimit: number;
  todayIso?: string;
}): CashbookQueryResult {
  const { transactions, activities, filters, page, pageSize, mobileLimit, todayIso } = params;
  const { rangeStart, rangeEnd } = resolvePeriodRange(
    filters.preset,
    filters.monthKey,
    filters.customStart,
    filters.customEnd,
    todayIso,
  );

  const activityNameMap = new Map<string, string>();
  for (const a of activities) {
    if (!a.deletedAt) activityNameMap.set(a.id, a.title.toLowerCase());
  }

  const q = filters.search.trim().toLowerCase();
  const filteredItems: Transaction[] = [];

  let totalIncome = 0;
  let totalExpense = 0;
  let activeCount = 0;
  let transferCount = 0;

  for (const tx of transactions) {
    if (tx.deletedAt) continue;
    if (!filters.showVoided && tx.status === 'void') continue;
    if (rangeStart && tx.date < rangeStart) continue;
    if (rangeEnd && tx.date > rangeEnd) continue;
    if (filters.fundId !== 'all' && tx.fundId !== filters.fundId) continue;
    if (filters.type !== 'all' && tx.type !== filters.type) continue;
    if (
      filters.accountId !== 'all' &&
      tx.accountId !== filters.accountId &&
      tx.toAccountId !== filters.accountId
    ) {
      continue;
    }
    if (filters.activityId !== 'all' && tx.activityId !== filters.activityId) continue;

    if (q) {
      const actTitle = tx.activityId ? activityNameMap.get(tx.activityId) ?? '' : '';
      const haystack = `${tx.receiptNumber} ${tx.category} ${tx.notes ?? ''} ${tx.picName} ${actTitle}`.toLowerCase();
      if (!haystack.includes(q)) continue;
    }

    filteredItems.push(tx);

    // Aggregate only posted (non-void) transactions; transfer never enters income/expense
    if (tx.status !== 'void') {
      activeCount += 1;
      const amt = Math.trunc(tx.amount);
      if (tx.type === 'income') totalIncome += amt;
      else if (tx.type === 'expense') totalExpense += amt;
      else if (tx.type === 'transfer') transferCount += 1;
    }
  }

  // Sort
  if (filters.sort === 'newest') {
    filteredItems.sort((a, b) =>
      b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt.localeCompare(a.createdAt),
    );
  } else if (filters.sort === 'oldest') {
    filteredItems.sort((a, b) =>
      a.date !== b.date ? a.date.localeCompare(b.date) : a.createdAt.localeCompare(b.createdAt),
    );
  } else {
    filteredItems.sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date));
  }

  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / safePageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * safePageSize;

  return {
    aggregates: {
      totalIncome,
      totalExpense,
      netCashflow: totalIncome - totalExpense,
      activeCount,
      transferCount,
      filteredCount: filteredItems.length,
    },
    filteredItems,
    desktopPageItems: filteredItems.slice(startIdx, startIdx + safePageSize),
    mobileBatchItems: filteredItems.slice(0, Math.max(1, mobileLimit)),
    totalPages,
    safePage,
    rangeStart,
    rangeEnd,
  };
}

export function useCashbookQuery(params: {
  filters: CashbookFilterState;
  page: number;
  pageSize: number;
  mobileLimit: number;
}) {
  const { filters, page, pageSize, mobileLimit } = params;

  const transactions = useLiveQuery(() => db.transactions.toArray(), [], []);
  const activities = useLiveQuery(() => db.activities.toArray(), [], []);

  // Load ONLY linkedEntityId Set for receipt badges (never hold photo Blobs in list state!)
  const [receiptTxIds, setReceiptTxIds] = useState<Set<string>>(() => new Set());
  const mediaCount = useLiveQuery(
    () => db.mediaFiles.where('kind').equals('receipt').count(),
    [],
    0,
  );

  useEffect(() => {
    let active = true;
    async function loadReceiptIds() {
      const ids = new Set<string>();
      await db.mediaFiles
        .where('kind')
        .equals('receipt')
        .each((m) => {
          if (!m.deletedAt) ids.add(m.linkedEntityId);
        });
      if (active) setReceiptTxIds(ids);
    }
    void loadReceiptIds();
    return () => {
      active = false;
    };
  }, [mediaCount]);

  const result = useMemo(
    () =>
      computeCashbookQuery({
        transactions,
        activities,
        filters,
        page,
        pageSize,
        mobileLimit,
      }),
    [transactions, activities, filters, page, pageSize, mobileLimit],
  );

  return {
    ...result,
    receiptTxIds,
    totalDatabaseCount: transactions.filter((t) => !t.deletedAt).length,
  };
}
