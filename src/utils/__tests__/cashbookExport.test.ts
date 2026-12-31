import { describe, expect, it } from 'vitest';
import {
  buildCashbookCsvContent,
  buildCashbookExcelXmlContent,
} from '../cashbookExport';
import type { Transaction } from '../../types/domain';

describe('Export CSV & Excel (.xls) Buku Kas', () => {
  const maps = {
    fundMap: new Map([['f1', 'Kas Operasional']]),
    accountMap: new Map([
      ['a1', 'Kas Tunai'],
      ['a2', 'Rekening Bank'],
    ]),
    activityMap: new Map([['act1', 'Kajian Subuh']]),
  };

  const items: Transaction[] = [
    {
      id: 't1',
      createdAt: '2026-12-10T05:00:00.000Z',
      updatedAt: '2026-12-10T05:00:00.000Z',
      deviceId: 'd1',
      revision: 1,
      deletedAt: null,
      date: '2026-12-10',
      type: 'income',
      amount: 1_500_000,
      fundId: 'f1',
      accountId: 'a1',
      activityId: 'act1',
      category: 'Infaq Jumat',
      picName: 'Bendahara',
      receiptNumber: 'MP-01',
      notes: 'Kotak "Utama", Pagi',
      status: 'posted',
    },
    {
      id: 't2',
      createdAt: '2026-12-11T05:00:00.000Z',
      updatedAt: '2026-12-11T05:00:00.000Z',
      deviceId: 'd1',
      revision: 1,
      deletedAt: null,
      date: '2026-12-11',
      type: 'transfer',
      amount: 500_000,
      fundId: 'f1',
      accountId: 'a1',
      toAccountId: 'a2',
      category: 'Setor Bank',
      picName: 'Bendahara',
      receiptNumber: 'MP-02',
      status: 'posted',
    },
  ];

  it('menghasilkan CSV ber-BOM UTF-8 dengan escaping RFC-4180 yang benar', () => {
    const csv = buildCashbookCsvContent(items, maps);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Tanggal,No. Bukti,Jenis');
    expect(csv).toContain('"Kotak ""Utama"", Pagi"');
    expect(csv).toContain('Mutasi Antar-Akun');
  });

  it('menghasilkan Excel XML (.xls) dengan tipe Number untuk kolom Nominal', () => {
    const xls = buildCashbookExcelXmlContent(items, maps);
    expect(xls).toContain('<Worksheet ss:Name="Buku Kas">');
    expect(xls).toContain('<Data ss:Type="Number">1500000</Data>');
    expect(xls).toContain('<Data ss:Type="String">Kajian Subuh</Data>');
  });
});
