import { describe, expect, it } from 'vitest';
import {
  computeDownscaledDimensions,
  fitDimensionsInsideBox,
} from '../canvasImageUtils';
import {
  buildReportDataset,
  generateWhatsAppReportText,
  getLatestJumatKamisRange,
} from '../reportService';
import type { Account, CommitteeMember, Fund, MosqueProfile, Transaction } from '../../types/domain';

const baseMeta = {
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  deviceId: 'dev-1',
  revision: 1,
  deletedAt: null,
};

describe('Gate Verifikasi Tahap 3 — Canvas Downscale & Report Engine', () => {
  it('computeDownscaledDimensions mempertahankan rasio aspek tanpa distorsi untuk landscape, portrait, square, dan gambar kecil', () => {
    const landscape = computeDownscaledDimensions(4000, 3000, 1200);
    expect(landscape).toEqual({ width: 1200, height: 900 });
    expect(landscape.width / landscape.height).toBeCloseTo(4000 / 3000, 5);

    const portrait = computeDownscaledDimensions(1800, 2400, 1200);
    expect(portrait).toEqual({ width: 1200, height: 1600 });
    expect(portrait.width / portrait.height).toBeCloseTo(1800 / 2400, 5);

    const square = computeDownscaledDimensions(2400, 2400, 1200);
    expect(square).toEqual({ width: 1200, height: 1200 });

    const small = computeDownscaledDimensions(800, 600, 1200);
    expect(small).toEqual({ width: 800, height: 600 });
  });

  it('fitDimensionsInsideBox memuat gambar ke dalam kotak grid PDF tanpa melebihi batas atau distorsi', () => {
    const fitPortrait = fitDimensionsInsideBox(1200, 1600, 84, 50);
    expect(fitPortrait.height).toBeCloseTo(50, 5);
    expect(fitPortrait.width).toBeCloseTo(37.5, 5);

    const fitLandscape = fitDimensionsInsideBox(1200, 600, 84, 50);
    expect(fitLandscape.width).toBeCloseTo(84, 5);
    expect(fitLandscape.height).toBeCloseTo(42, 5);
  });

  it('getLatestJumatKamisRange selalu menghasilkan rentang Jumat sampai Kamis (7 hari)', () => {
    // 2026-12-31 is Thursday
    const range = getLatestJumatKamisRange('2026-12-31');
    expect(range.startDate).toBe('2026-12-25'); // Friday
    expect(range.endDate).toBe('2026-12-31'); // Thursday
  });

  it('buildReportDataset & generateWhatsAppReportText menghitung saldo awal, mutasi periode, dan penandatangan dengan benar', () => {
    const funds: Fund[] = [
      { ...baseMeta, id: 'f1', code: 'operational', name: 'Kas Operasional', isDefault: true, sortOrder: 1 },
    ];
    const accounts: Account[] = [
      { ...baseMeta, id: 'a1', type: 'cash', name: 'Kas Tunai', isDefault: true, sortOrder: 1 },
      { ...baseMeta, id: 'a2', type: 'bank', name: 'Rekening Bank', isDefault: true, sortOrder: 2 },
    ];
    const transactions: Transaction[] = [
      {
        ...baseMeta,
        id: 't0',
        date: '2026-12-20', // before period -> opening balance
        type: 'income',
        amount: 2_000_000,
        fundId: 'f1',
        accountId: 'a1',
        category: 'Saldo Awal Infaq',
        picName: 'Bendahara',
        receiptNumber: 'MP-00',
        status: 'posted',
      },
      {
        ...baseMeta,
        id: 't1',
        date: '2026-12-26',
        type: 'income',
        amount: 1_500_000,
        fundId: 'f1',
        accountId: 'a1',
        category: 'Infaq Jumat',
        picName: 'Bendahara',
        receiptNumber: 'MP-01',
        status: 'posted',
      },
      {
        ...baseMeta,
        id: 't2',
        date: '2026-12-27',
        type: 'transfer',
        amount: 1_000_000,
        fundId: 'f1',
        accountId: 'a1',
        toAccountId: 'a2',
        category: 'Setor Bank',
        picName: 'Bendahara',
        receiptNumber: 'MP-02',
        status: 'posted',
      },
      {
        ...baseMeta,
        id: 't3',
        date: '2026-12-28',
        type: 'expense',
        amount: 500_000,
        fundId: 'f1',
        accountId: 'a2',
        category: 'Listrik & Air',
        picName: 'Bendahara',
        receiptNumber: 'MP-03',
        status: 'posted',
      },
      {
        ...baseMeta,
        id: 't4',
        date: '2026-12-29',
        type: 'expense',
        amount: 9_999_000,
        fundId: 'f1',
        accountId: 'a1',
        category: 'Voided Expense',
        picName: 'Bendahara',
        receiptNumber: 'MP-04',
        status: 'void',
        voidReason: 'Batal',
      },
    ];
    const members: CommitteeMember[] = [
      { ...baseMeta, id: 'm1', name: 'H. Ahmad', role: 'Ketua DKM', isActive: true, isSigner: true, signatureOrder: 1 },
      { ...baseMeta, id: 'm2', name: 'Ust. Budi', role: 'Bendahara', isActive: true, isSigner: true, signatureOrder: 2 },
    ];
    const profile: MosqueProfile = {
      ...baseMeta,
      id: 'p1',
      name: 'Masjid Al-Mubarok',
      address: 'Jl. Harmoni',
      contactPhone: '0812',
      bankAccountInfo: 'BSI 12345',
    };

    const dataset = buildReportDataset({
      options: {
        preset: 'weekly_jumat',
        startDate: '2026-12-25',
        endDate: '2026-12-31',
        fundId: 'all',
      },
      funds,
      accounts,
      transactions,
      activities: [],
      mediaFiles: [],
      members,
    });

    expect(dataset.openingBalance).toBe(2_000_000);
    expect(dataset.totalIncome).toBe(1_500_000);
    expect(dataset.totalExpense).toBe(500_000);
    expect(dataset.closingBalance).toBe(3_000_000);
    expect(dataset.cashTotal).toBe(2_500_000);
    expect(dataset.nonCashTotal).toBe(500_000);

    const wa = generateWhatsAppReportText({ profile, dataset, includePaymentInfo: true });
    expect(wa).toContain('MASJID AL-MUBAROK');
    expect(wa).toContain('BSI 12345');
    expect(wa).toContain('H. Ahmad');
    expect(wa).toContain('Ust. Budi');
  });
});
