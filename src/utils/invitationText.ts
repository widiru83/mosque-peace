import type { Activity, CommitteeMember, MosqueProfile } from '../types/domain';
import { parseIsoDate } from './calendarRecurrence';

export type WhatsAppInvitationStyle = 'formal' | 'broadcast';

export interface InvitationConfig {
  recipient: string;
  letterNumber: string;
  title: string;
  dateLabel: string;
  hijriDate: string;
  timeLabel: string;
  location: string;
  speakerOrPic: string;
  agendaNotes: string;
  signer1Name: string;
  signer1Role: string;
  signer2Name: string;
  signer2Role: string;
  includeContact: boolean;
  includePaymentInfo: boolean;
}

const ID_DAYS = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;
const ID_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;
const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'] as const;

export function formatIndonesianDateFull(isoDate: string): string {
  const d = parseIsoDate(isoDate);
  const dayName = ID_DAYS[d.getUTCDay()];
  const dayNum = d.getUTCDate();
  const monthName = ID_MONTHS[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  return `${dayName}, ${dayNum} ${monthName} ${year}`;
}

export function formatIndonesianDateRange(startDate: string, endDate?: string | null): string {
  const s = startDate.slice(0, 10);
  const e = endDate ? endDate.slice(0, 10) : '';
  if (!e || e <= s) {
    return formatIndonesianDateFull(s);
  }
  return `${formatIndonesianDateFull(s)} s.d. ${formatIndonesianDateFull(e)}`;
}

export function suggestLetterNumber(isoDate: string): string {
  const d = parseIsoDate(isoDate);
  const roman = ROMAN_MONTHS[d.getUTCMonth()] ?? 'I';
  const year = d.getUTCFullYear();
  return `001/UND-DKM/${roman}/${year}`;
}

export function formatActivityTimeLabel(activity: Activity): string {
  if (activity.startTime && activity.endTime) {
    return `${activity.startTime} – ${activity.endTime} WIB`;
  }
  if (activity.startTime) {
    return `${activity.startTime} WIB – Selesai`;
  }
  return 'Menyesuaikan';
}

export function buildDefaultInvitationConfig(
  activity: Activity,
  profile?: MosqueProfile,
  members: CommitteeMember[] = [],
): InvitationConfig {
  const activeMembers = members
    .filter((m) => !m.deletedAt && m.isActive)
    .sort((a, b) => a.signatureOrder - b.signatureOrder);

  const ketua =
    activeMembers.find((m) => m.role === 'Ketua DKM') ?? activeMembers[0];
  const sekretaris =
    activeMembers.find((m) => m.role === 'Sekretaris' && m.id !== ketua?.id) ??
    activeMembers.find((m) => m.id !== ketua?.id);

  const fallbackLocation = profile?.name
    ? profile.address
      ? `${profile.name} (${profile.address})`
      : profile.name
    : 'Masjid';

  return {
    recipient: 'Bapak/Ibu/Sdr/i Jamaah & Pengurus Masjid',
    letterNumber: suggestLetterNumber(activity.startDate),
    title: activity.title,
    dateLabel: formatIndonesianDateRange(activity.startDate, activity.endDate),
    hijriDate: '',
    timeLabel: formatActivityTimeLabel(activity),
    location: activity.location?.trim() || fallbackLocation,
    speakerOrPic: activity.picName?.trim() || '',
    agendaNotes: activity.description?.trim() || '',
    signer1Name: ketua?.name || 'Ketua DKM',
    signer1Role: ketua?.role || 'Ketua DKM',
    signer2Name: sekretaris?.name || '',
    signer2Role: sekretaris?.role || 'Sekretaris',
    includeContact: true,
    includePaymentInfo: false,
  };
}

export function generateWhatsAppInvitationText(
  config: InvitationConfig,
  profile: MosqueProfile | undefined,
  style: WhatsAppInvitationStyle,
): string {
  const mosqueName = profile?.name ?? 'Pengurus DKM Masjid';
  const lines: string[] = [];

  if (style === 'formal') {
    lines.push('_Bismillahirrahmanirrahim_');
    lines.push('_Assalamu\'alaikum Warahmatullahi Wabarakatuh_');
    lines.push('');
    lines.push(`*UNDANGAN RESMI — ${mosqueName.toUpperCase()}*`);
    if (config.letterNumber.trim()) {
      lines.push(`Nomor: ${config.letterNumber.trim()}`);
    }
    lines.push(`Perihal: *${config.title}*`);
    lines.push('');
    lines.push(`Kepada Yth.`);
    lines.push(`*${config.recipient}*`);
    lines.push('di Tempat');
    lines.push('');
    lines.push(
      `Dengan memohon rahmat dan ridho Allah SWT, kami mengundang Bapak/Ibu/Sdr/i untuk menghadiri kegiatan *${config.title}* yang insyaAllah akan dilaksanakan pada:`,
    );
  } else {
    lines.push('_Assalamu\'alaikum Warahmatullahi Wabarakatuh_');
    lines.push('');
    lines.push(`🕌 *UNDANGAN: ${config.title.toUpperCase()}*`);
    lines.push(`📍 ${mosqueName}`);
    lines.push('');
    lines.push(`Mengundang *${config.recipient}* untuk hadir pada:`);
  }

  lines.push('');
  lines.push(`• *Hari/Tanggal:* ${config.dateLabel}`);
  if (config.hijriDate.trim()) {
    lines.push(`• *Tanggal Hijriah:* ${config.hijriDate.trim()}`);
  }
  lines.push(`• *Waktu:* ${config.timeLabel}`);
  lines.push(`• *Tempat:* ${config.location}`);
  if (config.speakerOrPic.trim()) {
    lines.push(`• *Pemateri / PJ:* ${config.speakerOrPic.trim()}`);
  }
  if (config.agendaNotes.trim()) {
    lines.push(`• *Agenda / Catatan:* ${config.agendaNotes.trim()}`);
  }

  lines.push('');
  if (style === 'formal') {
    lines.push(
      'Demikian undangan ini kami sampaikan. Atas perhatian dan kehadiran Bapak/Ibu/Sdr/i, kami ucapkan _Jazakumullahu khairan katsiran_.',
    );
    lines.push('');
    lines.push('_Wassalamu\'alaikum Warahmatullahi Wabarakatuh_');
  } else {
    lines.push('Mari hadir dan ramaikan syiar masjid kita. _Jazakumullahu khairan._');
  }

  if (config.includeContact && (profile?.contactPhone || profile?.contactEmail)) {
    lines.push('');
    const contacts = [profile.contactPhone, profile.contactEmail].filter(Boolean).join(' • ');
    lines.push(`Narahubung: ${contacts}`);
  }

  if (config.includePaymentInfo && (profile?.bankAccountInfo || profile?.qrisInfo)) {
    lines.push('');
    lines.push('*Saluran Infaq Resmi:*');
    if (profile.bankAccountInfo) lines.push(`• Rekening: ${profile.bankAccountInfo}`);
    if (profile.qrisInfo) lines.push(`• QRIS: ${profile.qrisInfo}`);
  }

  const signers = [
    config.signer1Name.trim() ? `${config.signer1Role}: *${config.signer1Name.trim()}*` : '',
    config.signer2Name.trim() ? `${config.signer2Role}: *${config.signer2Name.trim()}*` : '',
  ].filter(Boolean);

  if (signers.length > 0) {
    lines.push('');
    lines.push(`Hormat kami, *${mosqueName}*`);
    for (const s of signers) lines.push(`• ${s}`);
  }

  return lines.join('\n');
}
