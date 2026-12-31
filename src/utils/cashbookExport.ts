import type { Transaction } from '../types/domain';

export interface CashbookExportMaps {
  fundMap: Map<string, string>;
  accountMap: Map<string, string>;
  activityMap: Map<string, string>;
}

const HEADERS = [
  'Tanggal',
  'No. Bukti',
  'Jenis',
  'Status',
  'Kategori',
  'Kantong Dana',
  'Akun Kas',
  'Akun Tujuan',
  'Kegiatan',
  'Nominal (IDR)',
  'PIC',
  'Catatan',
  'Alasan Void',
] as const;

function mapRowValues(tx: Transaction, maps: CashbookExportMaps): (string | number)[] {
  const jenis =
    tx.type === 'income'
      ? 'Pemasukan'
      : tx.type === 'expense'
        ? 'Pengeluaran'
        : 'Mutasi Antar-Akun';
  const status = tx.status === 'void' ? 'VOID' : 'Posted';

  return [
    tx.date,
    tx.receiptNumber,
    jenis,
    status,
    tx.category,
    tx.type === 'transfer' ? '-' : maps.fundMap.get(tx.fundId) ?? '-',
    maps.accountMap.get(tx.accountId) ?? '-',
    tx.type === 'transfer' ? maps.accountMap.get(tx.toAccountId ?? '') ?? '-' : '-',
    tx.activityId ? maps.activityMap.get(tx.activityId) ?? '-' : '-',
    Math.trunc(tx.amount),
    tx.picName,
    tx.notes ?? '',
    tx.voidReason ?? '',
  ];
}

function escapeCsvCell(val: string | number): string {
  const str = String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function escapeXml(val: string | number): string {
  return String(val)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function buildCashbookCsvContent(
  items: Transaction[],
  maps: CashbookExportMaps,
): string {
  const lines: string[] = [HEADERS.map(escapeCsvCell).join(',')];
  for (const tx of items) {
    lines.push(mapRowValues(tx, maps).map(escapeCsvCell).join(','));
  }
  // UTF-8 BOM for clean Excel compatibility
  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildCashbookExcelXmlContent(
  items: Transaction[],
  maps: CashbookExportMaps,
): string {
  const headerCells = HEADERS.map(
    (h) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`,
  ).join('');

  const dataRows = items
    .map((tx) => {
      const vals = mapRowValues(tx, maps);
      const cells = vals
        .map((v, idx) => {
          const isNumeric = idx === 9; // Nominal (IDR)
          return `<Cell><Data ss:Type="${isNumeric ? 'Number' : 'String'}">${escapeXml(v)}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#0F5C4C" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Buku Kas">
  <Table>
   <Row>${headerCells}</Row>
   ${dataRows}
  </Table>
 </Worksheet>
</Workbook>`;
}

function triggerFileDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCashbookCsv(
  items: Transaction[],
  maps: CashbookExportMaps,
  periodTag: string,
): void {
  const content = buildCashbookCsvContent(items, maps);
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const dateTag = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  triggerFileDownload(blob, `BukuKas_${periodTag}_${dateTag}.csv`);
}

export function exportCashbookExcel(
  items: Transaction[],
  maps: CashbookExportMaps,
  periodTag: string,
): void {
  const content = buildCashbookExcelXmlContent(items, maps);
  const blob = new Blob([content], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const dateTag = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  triggerFileDownload(blob, `BukuKas_${periodTag}_${dateTag}.xls`);
}
