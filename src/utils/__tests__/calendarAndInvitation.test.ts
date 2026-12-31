import { describe, expect, it } from 'vitest';
import {
  buildActivityIcsContent,
  projectActivitiesToRange,
} from '../calendarRecurrence';
import {
  buildDefaultInvitationConfig,
  generateWhatsAppInvitationText,
} from '../invitationText';
import { buildInvitationPdfBlob } from '../invitationPdf';
import type { Activity } from '../../types/domain';

const baseMeta = {
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  deviceId: 'dev-1',
  revision: 1,
  deletedAt: null,
};

describe('Gate Verifikasi Kalender & Undangan Kegiatan', () => {
  it('memproyeksikan kegiatan rutin mingguan lintas bulan tanpa duplikasi record', () => {
    const routine: Activity = {
      ...baseMeta,
      id: 'act-kajian',
      type: 'routine',
      title: 'Kajian Subuh Ahad & Jumat Berkah',
      category: 'Kajian Subuh',
      budgetTarget: 500_000,
      status: 'ongoing',
      startDate: '2027-01-01',
      startTime: '05:00',
      endTime: '06:30',
      isAllDay: false,
      recurrence: {
        frequency: 'weekly',
        daysOfWeek: [0, 5], // Ahad & Jumat
      },
    };

    const occs = projectActivitiesToRange([routine], '2027-01-01', '2027-02-07');
    // Jan 1 (Fri), 3 (Sun), 8 (Fri), 10 (Sun), 15, 17, 22, 24, 29, 31, Feb 5 (Fri), Feb 7 (Sun) = 12
    expect(occs).toHaveLength(12);
    expect(occs[0].date).toBe('2027-01-01');
    expect(occs[0].startTime).toBe('05:00');
  });

  it('memproyeksikan event khusus multi-hari (Ramadhan 30 hari) dengan rapi', () => {
    const ramadhan: Activity = {
      ...baseMeta,
      id: 'act-ramadhan',
      type: 'event',
      title: 'Program Ramadhan 1448H',
      category: 'Ramadhan',
      budgetTarget: 25_000_000,
      status: 'planned',
      startDate: '2027-02-08',
      endDate: '2027-03-09',
    };

    const occs = projectActivitiesToRange([ramadhan], '2027-02-01', '2027-03-15');
    expect(occs).toHaveLength(30);
    expect(occs[0].isMultiDaySpan).toBe(true);
    expect(occs[0].isAllDay).toBe(true);
  });

  it('menangani kegiatan lama tanpa startTime, location, atau recurrence tanpa error', () => {
    const legacy: Activity = {
      ...baseMeta,
      id: 'act-legacy',
      type: 'event',
      title: 'Kerja Bakti Lama',
      category: 'Kebersihan',
      budgetTarget: 0,
      status: 'completed',
      startDate: '2027-01-12',
    };

    const occs = projectActivitiesToRange([legacy], '2027-01-01', '2027-01-31');
    expect(occs).toHaveLength(1);
    expect(occs[0].isAllDay).toBe(true);

    const ics = buildActivityIcsContent(legacy, 'Masjid Al-Mubarok');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('SUMMARY:Kerja Bakti Lama');
  });

  it('menghasilkan teks undangan WA dan PDF yang aman saat profil/pengurus kosong dan deskripsi panjang', async () => {
    const longDesc =
      'Acara ini membahas persiapan operasional tahunan masjid secara mendalam termasuk pembagian tugas seksi dakwah, kebersihan, keuangan, serta rencana renovasi atap serambi utara agar jamaah semakin nyaman beribadah. '.repeat(
        4,
      );
    const act: Activity = {
      ...baseMeta,
      id: 'act-und',
      type: 'event',
      title: 'Rapat Kerja DKM 2027',
      category: 'Operasional',
      budgetTarget: 1_000_000,
      status: 'planned',
      startDate: '2027-01-10',
      description: longDesc,
    };

    const cfg = buildDefaultInvitationConfig(act, undefined, []);
    expect(cfg.timeLabel).toBe('Menyesuaikan');
    expect(cfg.location).toBe('Masjid');
    expect(cfg.signer1Name).toBe('Ketua DKM');

    const wa = generateWhatsAppInvitationText(cfg, undefined, 'formal');
    expect(wa).toContain('Rapat Kerja DKM 2027');
    expect(wa).toContain('Menyesuaikan');

    const { blob, fileName } = await buildInvitationPdfBlob({
      config: cfg,
      profile: undefined,
      logoMedia: undefined,
      style: 'official',
      activityDate: act.startDate,
    });
    expect(fileName).toBe('Undangan_Rapat_Kerja_DKM_2027_2027-01-10.pdf');
    expect(blob.size).toBeGreaterThan(1000);
  });
});
