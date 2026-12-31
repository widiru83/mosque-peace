import { describe, expect, it } from 'vitest';
import {
  assertPeriodUnlocked,
  computeLedgerSummary,
} from '../financeService';
import { MAX_MEDIA_BYTES, validateMediaFile } from '../mediaService';
import type { Account, Fund, PeriodLock, Transaction } from '../../types/domain';

const baseMeta = {
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  deviceId: 'dev-1',
  revision: 1,
  deletedAt: null,
};

const funds: Fund[] = [
  { ...baseMeta, id: 'f-ops', code: 'operational', name: 'Kas Operasional', isDefault: true, sortOrder: 1 },
  { ...baseMeta, id: 'f-zis', code: 'zis', name: 'Dana ZIS', isDefault: true, sortOrder: 2 },
];

const accounts: Account[] = [
  { ...baseMeta, id: 'a-cash', type: 'cash', name: 'Kas Tunai', isDefault: true, sortOrder: 1 },
  { ...baseMeta, id: 'a-bank', type: 'bank', name: 'Rekening Bank', isDefault: true, sortOrder: 2 },
];

describe('Gate Verifikasi Tahap 2 — Edge Cases', () => {
  it('(a) transaksi transfer tidak menggandakan total pemasukan/pengeluaran atau mengubah total saldo', () => {
    const txs: Transaction[] = [
      {
        ...baseMeta,
        id: 't1',
        date: '2026-12-10',
        type: 'income',
        amount: 1_000_000,
        fundId: 'f-ops',
        accountId: 'a-cash',
        category: 'Infaq Jumat',
        picName: 'Bendahara',
        receiptNumber: 'MP-01',
        status: 'posted',
      },
      {
        ...baseMeta,
        id: 't2',
        date: '2026-12-11',
        type: 'transfer',
        amount: 600_000,
        fundId: 'f-ops',
        accountId: 'a-cash',
        toAccountId: 'a-bank',
        category: 'Setor ke Bank',
        picName: 'Bendahara',
        receiptNumber: 'MP-02',
        status: 'posted',
      },
    ];

    const summary = computeLedgerSummary(txs, funds, accounts, '2026-12');
    expect(summary.monthIncome).toBe(1_000_000);
    expect(summary.monthExpense).toBe(0);
    expect(summary.totalBalance).toBe(1_000_000);
    expect(summary.fundBalances['f-ops']).toBe(1_000_000);
    expect(summary.accountBalances['a-cash']).toBe(400_000);
    expect(summary.accountBalances['a-bank']).toBe(600_000);
  });

  it('(b) transaksi void tidak masuk ke saldo maupun ringkasan pemasukan/pengeluaran', () => {
    const txs: Transaction[] = [
      {
        ...baseMeta,
        id: 't1',
        date: '2026-12-10',
        type: 'income',
        amount: 500_000,
        fundId: 'f-ops',
        accountId: 'a-cash',
        category: 'Infaq',
        picName: 'Bendahara',
        receiptNumber: 'MP-01',
        status: 'posted',
      },
      {
        ...baseMeta,
        id: 't2',
        date: '2026-12-10',
        type: 'income',
        amount: 9_000_000,
        fundId: 'f-ops',
        accountId: 'a-cash',
        category: 'Salah Input',
        picName: 'Bendahara',
        receiptNumber: 'MP-02',
        status: 'void',
        voidReason: 'Salah ketik nominal',
        voidedAt: '2026-12-10T05:00:00.000Z',
      },
    ];

    const summary = computeLedgerSummary(txs, funds, accounts, '2026-12');
    expect(summary.totalBalance).toBe(500_000);
    expect(summary.monthIncome).toBe(500_000);
    expect(summary.accountBalances['a-cash']).toBe(500_000);
  });

  it('(c) periode terkunci menolak penambahan/perubahan/pembatalan transaksi', () => {
    const locks: PeriodLock[] = [
      {
        ...baseMeta,
        id: 'lock-1',
        monthKey: '2026-11',
        lockedAt: '2026-12-01T00:00:00.000Z',
        lockedBy: 'Ketua DKM',
      },
    ];

    expect(() => assertPeriodUnlocked('2026-11', locks)).toThrow(/sedang dikunci/i);
    expect(() => assertPeriodUnlocked('2026-12', locks)).not.toThrow();
  });

  it('(d) file > 5 MB dan format tidak didukung ditolak dengan pesan jelas', () => {
    const oversized = validateMediaFile({
      name: 'nota-besar.jpg',
      type: 'image/jpeg',
      size: MAX_MEDIA_BYTES + 1,
    });
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) {
      expect(oversized.error).toContain('melebihi batas maksimal 5 MB');
    }

    const badFormat = validateMediaFile({
      name: 'dokumen.pdf',
      type: 'application/pdf',
      size: 1024,
    });
    expect(badFormat.ok).toBe(false);
    if (!badFormat.ok) {
      expect(badFormat.error).toContain('Hanya menerima JPG, PNG, atau WEBP');
    }

    const valid = validateMediaFile({
      name: 'nota-sah.webp',
      type: 'image/webp',
      size: 1024 * 500,
    });
    expect(valid.ok).toBe(true);
  });
});
