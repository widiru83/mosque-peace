import { jsPDF } from 'jspdf';
import type { MediaFile, MosqueProfile } from '../types/domain';
import {
  downscaleImageBlobToJpegDataUrl,
  fitDimensionsInsideBox,
} from '../services/canvasImageUtils';
import { formatIndonesianDateFull, type InvitationConfig } from './invitationText';

export type PdfInvitationStyle = 'official' | 'digital';

const EMERALD_RGB: [number, number, number] = [15, 92, 76];
const GOLD_RGB: [number, number, number] = [182, 141, 64];
const DARK_RGB: [number, number, number] = [28, 36, 33];
const MUTED_RGB: [number, number, number] = [83, 96, 91];
const MARBLE_RGB: [number, number, number] = [250, 248, 243];

export function buildInvitationPdfFileName(title: string, isoDate: string): string {
  const slug = title
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'Kegiatan';
  return `Undangan_${slug}_${isoDate.slice(0, 10)}.pdf`;
}

export async function buildInvitationPdfBlob(params: {
  config: InvitationConfig;
  profile?: MosqueProfile;
  logoMedia?: MediaFile;
  style: PdfInvitationStyle;
  activityDate: string;
}): Promise<{ blob: Blob; fileName: string }> {
  const { config, profile, logoMedia, style, activityDate } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 18;
  const contentW = pageW - margin * 2;

  const paintPageChrome = () => {
    if (style === 'digital') {
      doc.setFillColor(...MARBLE_RGB);
      doc.rect(0, 0, pageW, pageH, 'F');
      doc.setDrawColor(...GOLD_RGB);
      doc.setLineWidth(0.6);
      doc.rect(8, 8, pageW - 16, pageH - 16);
      doc.setDrawColor(...EMERALD_RGB);
      doc.setLineWidth(0.25);
      doc.rect(10.5, 10.5, pageW - 21, pageH - 21);
    }
  };

  paintPageChrome();

  // Kop Surat Masjid
  let y = 18;
  let textStartX = margin;

  if (logoMedia) {
    try {
      const scaled = await downscaleImageBlobToJpegDataUrl(logoMedia.blob, 400, 0.85);
      const box = fitDimensionsInsideBox(scaled.width, scaled.height, 20, 20);
      doc.addImage(scaled.dataUrl, 'JPEG', margin, y - 2, box.width, box.height);
      textStartX = margin + 24;
    } catch {
      // Fallback gracefully without logo
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...EMERALD_RGB);
  doc.text((profile?.name ?? 'DEWAN KEMAKMURAN MASJID').toUpperCase(), textStartX, y + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED_RGB);
  const addrLines = profile?.address
    ? doc.splitTextToSize(profile.address, contentW - (textStartX - margin))
    : [];
  if (addrLines.length > 0) {
    doc.text(addrLines, textStartX, y + 9.5);
  }
  const contactLine = [profile?.contactPhone, profile?.contactEmail].filter(Boolean).join('  •  ');
  const contactY = y + 9.5 + addrLines.length * 4;
  if (contactLine) {
    doc.text(contactLine, textStartX, contactY);
  }

  const headerBottomY = Math.max(y + 22, contactY + 4);
  doc.setDrawColor(...EMERALD_RGB);
  doc.setLineWidth(0.9);
  doc.line(margin, headerBottomY, pageW - margin, headerBottomY);
  doc.setDrawColor(...GOLD_RGB);
  doc.setLineWidth(0.4);
  doc.line(margin, headerBottomY + 1.5, pageW - margin, headerBottomY + 1.5);

  y = headerBottomY + 10;

  // Tanggal Surat (kanan) & Nomor/Perihal (kiri)
  const todayStr = formatIndonesianDateFull(new Date().toISOString().slice(0, 10));
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...DARK_RGB);
  doc.text(todayStr, pageW - margin, y, { align: 'right' });

  if (config.letterNumber.trim()) {
    doc.text(`Nomor   : ${config.letterNumber.trim()}`, margin, y);
    y += 5;
  }
  doc.text('Lampiran: -', margin, y);
  y += 5;
  doc.setFont('helvetica', 'bold');
  const perihalLines = doc.splitTextToSize(`Perihal  : Undangan ${config.title}`, contentW * 0.72);
  doc.text(perihalLines, margin, y);
  y += perihalLines.length * 5 + 6;

  // Kepada Yth
  doc.setFont('helvetica', 'normal');
  doc.text('Kepada Yth.', margin, y);
  y += 5;
  doc.setFont('helvetica', 'bold');
  const recipientLines = doc.splitTextToSize(config.recipient, contentW);
  doc.text(recipientLines, margin, y);
  y += recipientLines.length * 5;
  doc.setFont('helvetica', 'normal');
  doc.text('di Tempat', margin, y);
  y += 9;

  // Salam & Paragraf Pembuka
  doc.setFont('helvetica', 'italic');
  doc.text("Assalamu'alaikum Warahmatullahi Wabarakatuh,", margin, y);
  y += 7;

  doc.setFont('helvetica', 'normal');
  const openPara = doc.splitTextToSize(
    `Dengan memohon rahmat dan ridho Allah SWT, kami pengurus ${profile?.name ?? 'Masjid'} mengundang Bapak/Ibu/Sdr/i untuk menghadiri kegiatan "${config.title}", yang insyaAllah akan dilaksanakan pada:`,
    contentW,
  );
  doc.text(openPara, margin, y);
  y += openPara.length * 5 + 5;

  // Kotak Rincian Acara
  const details: [string, string][] = [
    ['Hari / Tanggal', config.dateLabel],
    ...(config.hijriDate.trim() ? [['Tanggal Hijriah', config.hijriDate.trim()] as [string, string]] : []),
    ['Waktu', config.timeLabel],
    ['Tempat', config.location],
    ...(config.speakerOrPic.trim()
      ? [['Pemateri / PJ', config.speakerOrPic.trim()] as [string, string]]
      : []),
    ...(config.agendaNotes.trim()
      ? [['Agenda / Catatan', config.agendaNotes.trim()] as [string, string]]
      : []),
  ];

  // Calculate box height dynamically with wrapped text
  const labelW = 36;
  const valW = contentW - labelW - 14;
  const wrappedRows = details.map(([k, v]) => ({
    label: k,
    lines: doc.splitTextToSize(v, valW) as string[],
  }));
  const boxHeight = wrappedRows.reduce((sum, r) => sum + Math.max(1, r.lines.length) * 5 + 2, 8);

  if (y + boxHeight > pageH - 45) {
    doc.addPage();
    paintPageChrome();
    y = 20;
  }

  doc.setFillColor(style === 'digital' ? 255 : 248, style === 'digital' ? 255 : 250, style === 'digital' ? 255 : 252);
  doc.setDrawColor(213, 220, 228);
  doc.roundedRect(margin, y, contentW, boxHeight, 2, 2, 'FD');
  doc.setFillColor(...GOLD_RGB);
  doc.rect(margin, y, 2.2, boxHeight, 'F');

  let rowY = y + 6.5;
  for (const row of wrappedRows) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...EMERALD_RGB);
    doc.text(row.label, margin + 6, rowY);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...DARK_RGB);
    doc.text(':', margin + labelW + 2, rowY);
    doc.text(row.lines, margin + labelW + 6, rowY);
    rowY += Math.max(1, row.lines.length) * 5 + 2;
  }

  y += boxHeight + 8;

  // Paragraf Penutup
  const closePara = doc.splitTextToSize(
    'Demikian undangan ini kami sampaikan. Atas perhatian, doa, dan kehadiran Bapak/Ibu/Sdr/i, kami ucapkan Jazakumullahu khairan katsiran.',
    contentW,
  );
  if (y + closePara.length * 5 + 16 > pageH - 28) {
    doc.addPage();
    paintPageChrome();
    y = 20;
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...DARK_RGB);
  doc.text(closePara, margin, y);
  y += closePara.length * 5 + 5;

  doc.setFont('helvetica', 'italic');
  doc.text("Wassalamu'alaikum Warahmatullahi Wabarakatuh.", margin, y);
  y += 12;

  // Blok Tanda Tangan (otomatis pindah halaman bila ruang tidak cukup)
  const signers: { role: string; name: string }[] = [];
  if (config.signer1Name.trim()) {
    signers.push({ role: config.signer1Role || 'Ketua DKM', name: config.signer1Name.trim() });
  }
  if (config.signer2Name.trim()) {
    signers.push({ role: config.signer2Role || 'Sekretaris', name: config.signer2Name.trim() });
  }

  if (signers.length > 0) {
    const sigBlockHeight = 36;
    if (y + sigBlockHeight > pageH - 26) {
      doc.addPage();
      paintPageChrome();
      y = 22;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...MUTED_RGB);
    doc.text(`Hormat kami, ${profile?.name ?? 'Pengurus DKM'}`, pageW / 2, y, { align: 'center' });
    y += 7;

    const colW = contentW / signers.length;
    signers.forEach((s, idx) => {
      const cx = margin + idx * colW + colW / 2;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...MUTED_RGB);
      doc.text(s.role, cx, y, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...DARK_RGB);
      doc.text(s.name, cx, y + 20, { align: 'center' });

      doc.setDrawColor(...GOLD_RGB);
      doc.line(cx - 24, y + 21.5, cx + 24, y + 21.5);
    });
  }

  // Footer opsional kontak / rekening
  const footerParts: string[] = [];
  if (config.includeContact && (profile?.contactPhone || profile?.contactEmail)) {
    footerParts.push(`CP: ${[profile.contactPhone, profile.contactEmail].filter(Boolean).join(' • ')}`);
  }
  if (config.includePaymentInfo && (profile?.bankAccountInfo || profile?.qrisInfo)) {
    const pay = [profile.bankAccountInfo, profile.qrisInfo].filter(Boolean).join(' | ');
    footerParts.push(`Infaq: ${pay}`);
  }
  if (footerParts.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED_RGB);
    const footerLines = doc.splitTextToSize(footerParts.join('   •   '), contentW);
    doc.text(footerLines, pageW / 2, pageH - 14, { align: 'center' });
  }

  const blob = doc.output('blob');
  const fileName = buildInvitationPdfFileName(config.title, activityDate);
  return { blob, fileName };
}
