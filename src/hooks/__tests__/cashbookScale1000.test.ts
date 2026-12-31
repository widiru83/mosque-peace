import { describe, expect, it } from 'vitest';
import {
  computeCashbookQuery,
  type CashbookFilterState,
} from '../useCashbookQuery';
import { buildPageNumbers } from '../../components/cashbook/CashbookPagination';
import type { Transaction } from '../../types/domain';

function buildSimulated1200Transactions(): Transaction[] {
  const rows: Transaction[] = [];
  for (let i = 0; i < 1200; i += 1) {
    const day = String((i % 28) + 1).padStart(2, '0');
    const mod = i % 10;
    // 50% income (100_000), 30% expense (50_000), 10% transfer (200_000), 10% void (999_000)
    const isVoid = mod === 9;
    const type =
      mod < 5 ? 'income' : mod < 8 ? 'expense' : mod === 8 ? 'transfer' : 'income';
    const amount =
      isVoid ? 999_000 : type === 'income' ? 100_000 : type === 'expense' ? 50_000 : 200_000;

    rows.push({
      id: `tx-${i}`,
      createdAt: `2026-12-${day}T08:00:00.000Z`,
      updatedAt: `2026-12-${day}T08:00:00.000Z`,
      deviceId: 'dev-1',
      revision: 1,
      deletedAt: null,
      date: `2026-12-${day}`,
      type,
      amount,
      fundId: i % 2 === 0 ? 'f-ops' : 'f-zis',
      accountId: 'a-cash',
      toAccountId: type === 'transfer' ? 'a-bank' : null,
      category: `Kategori ${mod}`,
      picName: 'Bendahara',
      receiptNumber: `MP-${i}`,
      status: isVoid ? 'void' : 'posted',
      voidReason: isVoid ? 'Test void' : null,
    });
  }
  return rows;
}

const baseFilters: CashbookFilterState = {
  preset: 'month',
  monthKey: '2026-12',
  customStart: '2026-12-01',
  customEnd: '2026-12-31',
  search: '',
  fundId: 'all',
  type: 'all',
  accountId: 'all',
  activityId: 'all',
  sort: 'newest',
  showVoided: false,
};

describe('Gate Verifikasi Optimasi Buku Kas (1.000+ Transaksi)', () => {
  const dataset = buildSimulated1200Transactions();
  // 1200 total -> 120 blocks of 10:
  // income posted: 5 * 120 = 600 * 100_000 = 60_000_000
  // expense posted: 3 * 120 = 360 * 50_000 = 18_000_000
  // transfer posted: 1 * 120 = 120 (excluded from income/expense)
  // void: 1 * 120 = 120 (excluded from aggregates)

  it('menghitung agregasi penuh pada halaman 2 tanpa terpotong pagination, mengecualikan transfer dan void', () => {
    const start = performance.now();
    const resPage2 = computeCashbookQuery({
      transactions: dataset,
      activities: [],
      filters: baseFilters,
      page: 2,
      pageSize: 25,
      mobileLimit: 20,
    });
    const elapsedMs = performance.now() - start;

    expect(elapsedMs).toBeLessThan(50);
    expect(resPage2.desktopPageItems).toHaveLength(25);
    expect(resPage2.mobileBatchItems).toHaveLength(20);
    expect(resPage2.safePage).toBe(2);
    expect(resPage2.aggregates.activeCount).toBe(1080); // 600 + 360 + 120
    expect(resPage2.aggregates.transferCount).toBe(120);
    expect(resPage2.aggregates.totalIncome).toBe(60_000_000);
    expect(resPage2.aggregates.totalExpense).toBe(18_000_000);
    expect(resPage2.aggregates.netCashflow).toBe(42_000_000);
  });

  it('menampilkan void saat showVoided=true tanpa memasukkannya ke nominal saldo', () => {
    const resWithVoid = computeCashbookQuery({
      transactions: dataset,
      activities: [],
      filters: { ...baseFilters, showVoided: true },
      page: 1,
      pageSize: 50,
      mobileLimit: 20,
    });

    expect(resWithVoid.aggregates.filteredCount).toBe(1200);
    expect(resWithVoid.aggregates.totalIncome).toBe(60_000_000);
    expect(resWithVoid.aggregates.totalExpense).toBe(18_000_000);
  });

  it('mengamankan halaman out-of-bounds saat filter dipersempit dan merender ellipsis pagination', () => {
    const narrowed = computeCashbookQuery({
      transactions: dataset,
      activities: [],
      filters: { ...baseFilters, search: 'MP-100' },
      page: 99,
      pageSize: 25,
      mobileLimit: 20,
    });

    expect(narrowed.safePage).toBe(1);
    expect(narrowed.totalPages).toBe(1);
    expect(buildPageNumbers(6, 14)).toEqual([1, 'ellipsis', 5, 6, 7, 'ellipsis', 14]);
  });
});
