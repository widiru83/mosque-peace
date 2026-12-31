import type { MediaFile, MosqueProfile } from '../types/domain';
import { formatRupiah } from '../theme/tokens';
import {
  formatCompactRupiahId,
  type CashflowTrendResult,
  type WeekCycleMode,
} from './cashflowTrend';

export function buildTrendPngFileName(
  mosqueName: string,
  periodLabel: string,
  date = new Date(),
): string {
  const slugMosque =
    mosqueName
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '')
      .slice(0, 28) || 'Masjid';
  const slugPeriod =
    periodLabel
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '')
      .slice(0, 20) || 'Tren';
  const ymd = date.toISOString().slice(0, 10).replaceAll('-', '');
  return `TrenKas_${slugMosque}_${slugPeriod}_${ymd}.png`;
}

function loadBlobImage(blob: Blob): Promise<{ img: HTMLImageElement; revoke: () => void }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve({ img, revoke: () => URL.revokeObjectURL(url) });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal memuat logo masjid.'));
    };
    img.src = url;
  });
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export async function renderTrendChartPngBlob(params: {
  trend: CashflowTrendResult;
  profile?: MosqueProfile;
  logoMedia?: MediaFile;
  periodLabel: string;
  fundLabel: string;
  weekCycle: WeekCycleMode;
  showNetLine: boolean;
}): Promise<{ blob: Blob; fileName: string }> {
  const { trend, profile, logoMedia, periodLabel, fundLabel, weekCycle, showNetLine } = params;
  const W = 1600;
  const H = 900;
  const pad = 48;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context tidak tersedia.');
  }

  let revokeLogo: (() => void) | null = null;
  try {
    // 1. Warm Marble Background + Subtle Gold Frame
    ctx.fillStyle = '#FAF8F3';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#B68D40';
    ctx.lineWidth = 2;
    roundRectPath(ctx, 20, 20, W - 40, H - 40, 18);
    ctx.stroke();

    // 2. Header (Logo + Mosque Name + Title + Subtitle)
    let textX = pad;
    if (logoMedia) {
      try {
        const loaded = await loadBlobImage(logoMedia.blob);
        revokeLogo = loaded.revoke;
        const maxSide = 74;
        const scale = Math.min(
          maxSide / (loaded.img.naturalWidth || maxSide),
          maxSide / (loaded.img.naturalHeight || maxSide),
        );
        const dw = (loaded.img.naturalWidth || maxSide) * scale;
        const dh = (loaded.img.naturalHeight || maxSide) * scale;
        ctx.drawImage(loaded.img, pad, 44, dw, dh);
        textX = pad + dw + 20;
      } catch {
        // Proceed cleanly without logo
      }
    }

    const mosqueName = profile?.name ?? 'Masjid Agung Al-Mubarok';
    ctx.fillStyle = '#7E5E22';
    ctx.font = '700 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(mosqueName.toUpperCase(), textX, 66);

    ctx.fillStyle = '#1C2421';
    ctx.font = '700 32px system-ui, -apple-system, sans-serif';
    ctx.fillText('Tren Pemasukan & Pengeluaran', textX, 104);

    const granText =
      trend.granularity === 'week'
        ? `Per Pekan (${weekCycle === 'fri_thu' ? 'Siklus Jumat–Kamis' : 'Siklus Senin–Ahad'})`
        : trend.granularity === 'day'
          ? 'Per Hari'
          : 'Per Bulan';
    ctx.fillStyle = '#53605B';
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Periode: ${periodLabel}  •  ${granText}  •  ${fundLabel}`, textX, 134);

    // 3. KPI Strip (3 boxes)
    const kpiY = 160;
    const kpiH = 98;
    const kpiGap = 20;
    const kpiW = (W - pad * 2 - kpiGap * 2) / 3;
    const unitLabel =
      trend.granularity === 'week' ? 'pekan' : trend.granularity === 'day' ? 'hari' : 'bulan';

    const kpis = [
      {
        title: 'Total Pemasukan',
        value: formatRupiah(trend.totalIncome),
        sub: `Rata-rata ${formatRupiah(trend.averageIncome)} / ${unitLabel}`,
        color: '#0F5C4C',
      },
      {
        title: 'Total Pengeluaran',
        value: formatRupiah(trend.totalExpense),
        sub: `Rata-rata ${formatRupiah(trend.averageExpense)} / ${unitLabel}`,
        color: '#B85245',
      },
      {
        title: 'Selisih Bersih',
        value: formatRupiah(trend.totalNet),
        sub: `Rata-rata ${formatRupiah(trend.averageNet)} / ${unitLabel}`,
        color: trend.totalNet >= 0 ? '#0F5C4C' : '#B85245',
      },
    ];

    kpis.forEach((k, idx) => {
      const kx = pad + idx * (kpiW + kpiGap);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#E5DFD3';
      ctx.lineWidth = 1.5;
      roundRectPath(ctx, kx, kpiY, kpiW, kpiH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#53605B';
      ctx.font = '600 16px system-ui, -apple-system, sans-serif';
      ctx.fillText(k.title, kx + 20, kpiY + 30);

      ctx.fillStyle = k.color;
      ctx.font = '700 28px system-ui, -apple-system, sans-serif';
      ctx.fillText(k.value, kx + 20, kpiY + 64);

      ctx.fillStyle = '#53605B';
      ctx.font = '500 14px system-ui, -apple-system, sans-serif';
      ctx.fillText(k.sub, kx + 20, kpiY + 86);
    });

    // 4. Main Chart Area
    const chartBoxX = pad;
    const chartBoxY = 280;
    const chartBoxW = W - pad * 2;
    const chartBoxH = 510;

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E5DFD3';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, chartBoxX, chartBoxY, chartBoxW, chartBoxH, 14);
    ctx.fill();
    ctx.stroke();

    const plotLeft = chartBoxX + 118;
    const plotRight = chartBoxX + chartBoxW - 36;
    const plotTop = chartBoxY + 40;
    const plotBottom = chartBoxY + chartBoxH - 64;
    const plotW = plotRight - plotLeft;
    const plotH = plotBottom - plotTop;

    const maxVal = Math.max(
      1,
      ...trend.buckets.map((b) => Math.max(b.income, b.expense)),
    );
    const yTicks = 4;

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let t = 0; t <= yTicks; t += 1) {
      const ratio = t / yTicks;
      const val = Math.round(maxVal * ratio);
      const yy = plotBottom - plotH * ratio;

      ctx.strokeStyle = '#E5DFD3';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotLeft, yy);
      ctx.lineTo(plotRight, yy);
      ctx.stroke();

      ctx.fillStyle = '#53605B';
      ctx.font = '500 15px system-ui, -apple-system, sans-serif';
      ctx.fillText(formatCompactRupiahId(val), plotLeft - 14, yy);
    }

    const n = Math.max(1, trend.buckets.length);
    const slotW = plotW / n;
    const barW = Math.min(34, Math.max(8, slotW * 0.28));
    const barGap = Math.max(3, barW * 0.18);
    const showBarLabels = n <= 13;

    const netPoints: { x: number; y: number }[] = [];

    trend.buckets.forEach((b, idx) => {
      const centerX = plotLeft + idx * slotW + slotW / 2;
      const incH = (b.income / maxVal) * plotH;
      const expH = (b.expense / maxVal) * plotH;

      const incX = centerX - barGap / 2 - barW;
      const expX = centerX + barGap / 2;

      // Income bar
      ctx.fillStyle = '#0F5C4C';
      roundRectPath(ctx, incX, plotBottom - incH, barW, Math.max(2, incH), 4);
      ctx.fill();

      // Expense bar
      ctx.fillStyle = '#B85245';
      roundRectPath(ctx, expX, plotBottom - expH, barW, Math.max(2, expH), 4);
      ctx.fill();

      if (showBarLabels) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.font = '600 12px system-ui, -apple-system, sans-serif';
        if (b.income > 0) {
          ctx.fillStyle = '#0F5C4C';
          ctx.fillText(formatCompactRupiahId(b.income).replace('Rp ', ''), incX + barW / 2, plotBottom - incH - 4);
        }
        if (b.expense > 0) {
          ctx.fillStyle = '#B85245';
          ctx.fillText(formatCompactRupiahId(b.expense).replace('Rp ', ''), expX + barW / 2, plotBottom - expH - 4);
        }
      }

      // Net trend coordinate (clamped within plot)
      const clampedNet = Math.max(0, Math.min(maxVal, b.net));
      const netY = plotBottom - (clampedNet / maxVal) * plotH;
      netPoints.push({ x: centerX, y: netY });

      // X-axis label
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#1C2421';
      ctx.font = '600 14px system-ui, -apple-system, sans-serif';
      ctx.fillText(b.label, centerX, plotBottom + 14);
    });

    // Optional Net Trend Line
    if (showNetLine && netPoints.length > 1) {
      ctx.strokeStyle = '#7E5E22';
      ctx.lineWidth = 3;
      ctx.beginPath();
      netPoints.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();

      for (const pt of netPoints) {
        ctx.fillStyle = '#B68D40';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // 5. Legend & Footer
    const footerY = 824;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    // Legend dots
    ctx.fillStyle = '#0F5C4C';
    ctx.fillRect(pad, footerY - 7, 16, 14);
    ctx.fillStyle = '#1C2421';
    ctx.font = '600 15px system-ui, -apple-system, sans-serif';
    ctx.fillText('Pemasukan', pad + 24, footerY);

    ctx.fillStyle = '#B85245';
    ctx.fillRect(pad + 135, footerY - 7, 16, 14);
    ctx.fillStyle = '#1C2421';
    ctx.fillText('Pengeluaran', pad + 159, footerY);

    if (showNetLine) {
      ctx.fillStyle = '#7E5E22';
      ctx.beginPath();
      ctx.arc(pad + 290, footerY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1C2421';
      ctx.fillText('Garis Selisih Bersih', pad + 304, footerY);
    }

    const nowStr = new Date().toLocaleString('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    ctx.textAlign = 'right';
    ctx.fillStyle = '#53605B';
    ctx.font = '500 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `Dihasilkan melalui Mosque Peace • ${nowStr} • Tidak termasuk mutasi antar-akun & transaksi batal`,
      W - pad,
      footerY,
    );

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Gagal menghasilkan PNG.'))),
        'image/png',
      );
    });

    const fileName = buildTrendPngFileName(mosqueName, periodLabel);
    return { blob, fileName };
  } finally {
    if (revokeLogo) revokeLogo();
    canvas.width = 0;
    canvas.height = 0;
  }
}

export function triggerPngBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
