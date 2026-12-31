import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatRupiah } from '../theme/tokens';
import type { Account, Fund, MediaFile, MosqueProfile } from '../types/domain';
import {
  downscaleImageBlobToJpegDataUrl,
  fitDimensionsInsideBox,
} from './canvasImageUtils';
import type { ReportDataset } from './reportService';

const EMERALD_RGB: [number, number, number] = [15, 92, 76];
const GOLD_RGB: [number, number, number] = [182, 141, 64];
const DARK_TEXT_RGB: [number, number, number] = [28, 36, 33];
const MUTED_TEXT_RGB: [number, number, number] = [83, 96, 91];
const LIGHT_BG_RGB: [number, number, number] = [250, 248, 243];

type DocWithAutoTable = jsPDF & { lastAutoTable?: { finalY: number } };

export async function generatePdfReport(params: {
  profile?: MosqueProfile;
  logoMedia?: MediaFile;
  dataset: ReportDataset;
  funds: Fund[];
  accounts: Account[];
}): Promise<void> {
  const { profile, logoMedia, dataset, funds, accounts } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as DocWithAutoTable;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  const fundMap = new Map(funds.map((f) => [f.id, f.name]));
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));

  // 1. Kop Masjid
  let headerTextX = margin;
  if (logoMedia) {
    try {
      const scaledLogo = await downscaleImageBlobToJpegDataUrl(logoMedia.blob, 400, 0.8);
      const box = fitDimensionsInsideBox(scaledLogo.width, scaledLogo.height, 18, 18);
      doc.addImage(scaledLogo.dataUrl, 'JPEG', margin, 12, box.width, box.height);
      headerTextX = margin + 22;
    } catch {
      // Proceed cleanly without logo if decode fails
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...EMERALD_RGB);
  doc.text(profile?.name ?? 'Masjid Agung Al-Mubarok', headerTextX, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED_TEXT_RGB);
  if (profile?.address) {
    doc.text(profile.address, headerTextX, 22);
  }
  const contactLine = [profile?.contactPhone, profile?.contactEmail].filter(Boolean).join(' • ');
  if (contactLine) {
    doc.text(contactLine, headerTextX, 26.5);
  }

  doc.setDrawColor(...GOLD_RGB);
  doc.setLineWidth(0.6);
  doc.line(margin, 32, pageWidth - margin, 32);

  let y = 39;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...DARK_TEXT_RGB);
  doc.text('LAPORAN KEUANGAN & KEGIATAN MASJID', margin, y);

  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED_TEXT_RGB);
  doc.text(`Periode: ${dataset.periodLabel}   |   Filter: ${dataset.fundFilterLabel}`, margin, y);

  y += 5;

  // 2. Ringkasan Saldo per Kantong Dana
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Kantong Dana', 'Saldo Awal', 'Pemasukan', 'Pengeluaran', 'Saldo Akhir']],
    body: [
      ...dataset.fundRows.map((f) => [
        f.fundName,
        formatRupiah(f.openingBalance),
        formatRupiah(f.income),
        formatRupiah(f.expense),
        formatRupiah(f.closingBalance),
      ]),
      [
        'TOTAL GABUNGAN',
        formatRupiah(dataset.openingBalance),
        formatRupiah(dataset.totalIncome),
        formatRupiah(dataset.totalExpense),
        formatRupiah(dataset.closingBalance),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: EMERALD_RGB, textColor: [255, 255, 255], fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: DARK_TEXT_RGB },
    alternateRowStyles: { fillColor: LIGHT_BG_RGB },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 6;

  // Posisi Kas per Akun
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Akun Kas', 'Tipe', 'Posisi Saldo Akhir']],
    body: dataset.accountRows.map((a) => [
      a.accountName,
      a.accountType.toUpperCase(),
      formatRupiah(a.balance),
    ]),
    theme: 'grid',
    headStyles: { fillColor: GOLD_RGB, textColor: [255, 255, 255], fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: DARK_TEXT_RGB },
    columnStyles: { 2: { halign: 'right', fontStyle: 'bold' } },
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 8;

  // 3. Tabel Mutasi Transaksi (non-void)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...EMERALD_RGB);
  doc.text(`Rincian Mutasi Transaksi (${dataset.periodTransactions.length} transaksi)`, margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Tanggal', 'No. Kwitansi', 'Jenis', 'Kategori & Keterangan', 'Kantong / Akun', 'Nominal']],
    body:
      dataset.periodTransactions.length === 0
        ? [['-', '-', '-', 'Tidak ada transaksi pada periode ini.', '-', '-']]
        : dataset.periodTransactions.map((tx) => {
            const jenis =
              tx.type === 'income' ? 'Masuk' : tx.type === 'expense' ? 'Keluar' : 'MUTASI';
            const ket = tx.notes ? `${tx.category} — ${tx.notes}` : tx.category;
            const jalur =
              tx.type === 'transfer'
                ? `${accountMap.get(tx.accountId) ?? '-'} -> ${accountMap.get(tx.toAccountId ?? '') ?? '-'}`
                : `${fundMap.get(tx.fundId) ?? '-'} (${accountMap.get(tx.accountId) ?? '-'})`;
            return [tx.date, tx.receiptNumber, jenis, ket, jalur, formatRupiah(tx.amount)];
          }),
    theme: 'striped',
    headStyles: { fillColor: EMERALD_RGB, textColor: [255, 255, 255], fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: DARK_TEXT_RGB },
    columnStyles: { 5: { halign: 'right', fontStyle: 'bold' } },
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 8;

  // 4. Ringkasan Kegiatan & Serapan RAB Event Khusus
  if (dataset.eventRows.length > 0) {
    if (y > pageHeight - 45) {
      doc.addPage();
      y = margin;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...EMERALD_RGB);
    doc.text('Ringkasan Kegiatan & Serapan RAB Event Khusus', margin, y);
    y += 3;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Event Khusus', 'Kategori', 'Target RAB', 'Realisasi', 'Serapan']],
      body: dataset.eventRows.map((ev) => [
        ev.title,
        ev.category,
        formatRupiah(ev.budgetTarget),
        formatRupiah(ev.expenseTotal),
        `${ev.absorptionPercent}%`,
      ]),
      theme: 'grid',
      headStyles: { fillColor: EMERALD_RGB, textColor: [255, 255, 255], fontSize: 8 },
      bodyStyles: { fontSize: 8, textColor: DARK_TEXT_RGB },
      columnStyles: {
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right', fontStyle: 'bold' },
      },
    });

    y = (doc.lastAutoTable?.finalY ?? y) + 8;
  }

  // 5. Lampiran Grid Foto Kegiatan (2 kolom per baris, auto-downscale 1200px JPEG 0.72)
  if (dataset.activityMedia.length > 0) {
    const colGap = 6;
    const colWidth = (pageWidth - margin * 2 - colGap) / 2;
    const imgBoxHeight = 54;
    const cellTotalHeight = imgBoxHeight + 13;

    if (y + 18 > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...EMERALD_RGB);
    doc.text(`Lampiran Dokumentasi Kegiatan (${dataset.activityMedia.length} foto)`, margin, y);
    y += 5;

    for (let i = 0; i < dataset.activityMedia.length; i += 2) {
      if (y + cellTotalHeight > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }

      const rowSlice = dataset.activityMedia.slice(i, i + 2);
      for (let col = 0; col < rowSlice.length; col++) {
        const media = rowSlice[col];
        const cellX = margin + col * (colWidth + colGap);

        doc.setDrawColor(227, 221, 208);
        doc.setFillColor(...LIGHT_BG_RGB);
        doc.roundedRect(cellX, y, colWidth, cellTotalHeight - 2, 2, 2, 'FD');

        try {
          const scaled = await downscaleImageBlobToJpegDataUrl(media.blob, 1200, 0.72);
          const fit = fitDimensionsInsideBox(
            scaled.width,
            scaled.height,
            colWidth - 4,
            imgBoxHeight - 4,
          );
          const offsetX = cellX + (colWidth - fit.width) / 2;
          const offsetY = y + 2 + (imgBoxHeight - 4 - fit.height) / 2;
          doc.addImage(scaled.dataUrl, 'JPEG', offsetX, offsetY, fit.width, fit.height);
        } catch {
          doc.setFontSize(8);
          doc.setTextColor(...MUTED_TEXT_RGB);
          doc.text('Gagal memuat gambar', cellX + 4, y + 20);
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(...DARK_TEXT_RGB);
        const caption = (media.caption || media.fileName).slice(0, 42);
        doc.text(caption, cellX + 3, y + imgBoxHeight + 3);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(...MUTED_TEXT_RGB);
        doc.text(media.createdAt.slice(0, 10), cellX + 3, y + imgBoxHeight + 7.5);
      }

      y += cellTotalHeight;
    }

    y += 4;
  }

  // 6. Blok Tanda Tangan Pengurus (pindah halaman otomatis jika ruang tidak cukup)
  if (dataset.signers.length > 0) {
    const requiredSigHeight = 44;
    if (y + requiredSigHeight > pageHeight - margin) {
      doc.addPage();
      y = margin + 4;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED_TEXT_RGB);
    doc.text(`Dicetak pada ${new Date().toISOString().slice(0, 10)} • Mengetahui Pengurus DKM:`, margin, y);
    y += 7;

    const displayedSigners = dataset.signers.slice(0, 3);
    const sigColW = (pageWidth - margin * 2) / displayedSigners.length;

    displayedSigners.forEach((signer, idx) => {
      const cx = margin + idx * sigColW + sigColW / 2;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...MUTED_TEXT_RGB);
      doc.text(signer.role, cx, y, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...DARK_TEXT_RGB);
      doc.text(signer.name, cx, y + 20, { align: 'center' });

      doc.setDrawColor(...GOLD_RGB);
      doc.line(cx - 22, y + 21.5, cx + 22, y + 21.5);
    });
  }

  const safeFilePeriod = dataset.startDate.replaceAll('-', '');
  doc.save(`Laporan-Mosque-Peace-${safeFilePeriod}.pdf`);
}
