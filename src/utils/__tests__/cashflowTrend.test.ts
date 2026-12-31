import { describe, expect, it, vi } from 'vitest';
import {
  computeCashflowTrend,
  formatCompactRupiahId,
} from '../cashflowTrend';
import {
  buildTrendPngFileName,
  triggerPngBlobDownload,
} from '../trendChartExport';
import type { Transaction } from '../../types/domain';

const baseMeta = {
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  deviceId: 'dev-1',
  revision: 1,
  deletedAt: null,
};

function makeTx(
  id: string,
  date: string,
  type: Transaction['type'],
  amount: number,
  fundId = 'f-ops',
  status: Transaction['status'] = 'posted',
): Transaction {
  return {
    ...baseMeta,
    id,
    date,
    type,
    amount,
    fundId,
    accountId: 'a-cash',
    toAccountId: type === 'transfer' ? 'a-bank' : null,
    category: 'Test',
    picName: 'Bendahara',
    receiptNumber: `MP-${id}`,
    status,
  };
}

describe('Gate Verifikasi Tren Pemasukan & Pengeluaran', () => {
  it('preset 4 Minggu dan 8 Minggu menghasilkan tepat 4 & 8 pekan berurutan dengan siklus Jumat-Kamis vs Senin-Ahad', () => {
    // 2026-12-31 is Thursday
    const friThu4 = computeCashflowTrend({
      transactions: [],
      preset: '4w',
      fundId: 'all',
      weekCycle: 'fri_thu',
      todayIso: '2026-12-31',
    });
    expect(friThu4.buckets).toHaveLength(4);
    expect(friThu4.buckets[3].startDate).toBe('2026-12-25'); // Friday
    expect(friThu4.buckets[3].endDate).toBe('2026-12-31'); // Thursday

    const monSun8 = computeCashflowTrend({
      transactions: [],
      preset: '8w',
      fundId: 'all',
      weekCycle: 'mon_sun',
      todayIso: '2026-12-31',
    });
    expect(monSun8.buckets).toHaveLength(8);
    expect(monSun8.buckets[7].startDate).toBe('2026-12-28'); // Monday
    expect(monSun8.buckets[7].endDate).toBe('2027-01-03'); // Sunday (cross-year)
  });

  it('preset 3, 6, dan 12 Bulan menghasilkan jumlah bulan tepat termasuk bulan bernilai 0', () => {
    expect(
      computeCashflowTrend({
        transactions: [],
        preset: '3m',
        fundId: 'all',
        weekCycle: 'fri_thu',
        todayIso: '2026-12-31',
      }).buckets,
    ).toHaveLength(3);

    expect(
      computeCashflowTrend({
        transactions: [],
        preset: '6m',
        fundId: 'all',
        weekCycle: 'fri_thu',
        todayIso: '2026-12-31',
      }).buckets,
    ).toHaveLength(6);

    const twelve = computeCashflowTrend({
      transactions: [],
      preset: '12m',
      fundId: 'all',
      weekCycle: 'fri_thu',
      todayIso: '2026-12-31',
    });
    expect(twelve.buckets).toHaveLength(12);
    expect(twelve.buckets[0].key).toBe('2026-01');
    expect(twelve.buckets[11].key).toBe('2026-12');
  });

  it('rentang Custom mendukung granularitas otomatis serta override manual ke mingguan', () => {
    const autoDay = computeCashflowTrend({
      transactions: [],
      preset: 'custom',
      fundId: 'all',
      weekCycle: 'fri_thu',
      customStart: '2026-12-01',
      customEnd: '2026-12-10',
      customGranularity: 'auto',
    });
    expect(autoDay.granularity).toBe('day');
    expect(autoDay.buckets).toHaveLength(10);

    const overrideWeek = computeCashflowTrend({
      transactions: [],
      preset: 'custom',
      fundId: 'all',
      weekCycle: 'fri_thu',
      customStart: '2026-10-01',
      customEnd: '2026-12-31',
      customGranularity: 'week',
    });
    expect(overrideWeek.granularity).toBe('week');
    expect(overrideWeek.buckets.length).toBeGreaterThanOrEqual(13);
  });

  it('filter Kantong Dana akurat dan mengecualikan transfer serta void', () => {
    const txs = [
      makeTx('1', '2026-12-26', 'income', 1_000_000, 'f-ops', 'posted'),
      makeTx('2', '2026-12-26', 'expense', 300_000, 'f-ops', 'posted'),
      makeTx('3', '2026-12-27', 'income', 5_000_000, 'f-zis', 'posted'),
      makeTx('4', '2026-12-27', 'transfer', 400_000, 'f-ops', 'posted'),
      makeTx('5', '2026-12-28', 'income', 9_000_000, 'f-ops', 'void'),
    ];

    const opsOnly = computeCashflowTrend({
      transactions: txs,
      preset: '4w',
      fundId: 'f-ops',
      weekCycle: 'fri_thu',
      todayIso: '2026-12-31',
    });

    expect(opsOnly.totalIncome).toBe(1_000_000);
    expect(opsOnly.totalExpense).toBe(300_000);
    expect(opsOnly.totalNet).toBe(700_000);
    expect(formatCompactRupiahId(2_500_000)).toBe('Rp 2,5 jt');
  });

  it('penamaan file PNG bersih dan triggerPngBlobDownload memanggil URL.revokeObjectURL', () => {
    const name = buildTrendPngFileName(
      'Masjid Al-Ikhlas',
      '8 Minggu',
      new Date('2026-12-31T00:00:00.000Z'),
    );
    expect(name).toBe('TrenKas_MasjidAlIkhlas_8Minggu_20261231.png');

    vi.useFakeTimers();
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const origDoc = globalThis.document;
    const fakeAnchor = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal('document', {
      createElement: () => fakeAnchor,
      body: { appendChild: vi.fn() },
    });

    triggerPngBlobDownload(new Blob(['png']), name);
    vi.runAllTimers();

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-url');

    vi.stubGlobal('document', origDoc);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
});
