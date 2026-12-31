import { useEffect, useMemo, useState } from 'react';
import {
  X,
  Copy,
  Check,
  Send,
  FileDown,
  Share2,
  RotateCcw,
  MessageSquareText,
  FileText,
} from 'lucide-react';
import type { Activity, CommitteeMember, MediaFile, MosqueProfile } from '../../types/domain';
import {
  buildDefaultInvitationConfig,
  generateWhatsAppInvitationText,
  type InvitationConfig,
  type WhatsAppInvitationStyle,
} from '../../utils/invitationText';
import {
  buildInvitationPdfBlob,
  type PdfInvitationStyle,
} from '../../utils/invitationPdf';

interface ActivityInvitationModalProps {
  activity: Activity | null;
  profile?: MosqueProfile;
  logoMedia?: MediaFile;
  members: CommitteeMember[];
  onClose: () => void;
}

export function ActivityInvitationModal({
  activity,
  profile,
  logoMedia,
  members,
  onClose,
}: ActivityInvitationModalProps) {
  const [activeTab, setActiveTab] = useState<'wa' | 'pdf'>('wa');
  const [waStyle, setWaStyle] = useState<WhatsAppInvitationStyle>('formal');
  const [pdfStyle, setPdfStyle] = useState<PdfInvitationStyle>('official');

  const [config, setConfig] = useState<InvitationConfig>(() =>
    activity
      ? buildDefaultInvitationConfig(activity, profile, members)
      : buildDefaultInvitationConfig({
          id: '',
          createdAt: '',
          updatedAt: '',
          deviceId: '',
          revision: 1,
          type: 'routine',
          title: '',
          category: '',
          budgetTarget: 0,
          status: 'planned',
          startDate: new Date().toISOString().slice(0, 10),
        }),
  );

  const [waText, setWaText] = useState('');
  const [waEditedManually, setWaEditedManually] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [canShareFile, setCanShareFile] = useState(false);

  const activeMembers = useMemo(
    () =>
      members
        .filter((m) => !m.deletedAt && m.isActive)
        .sort((a, b) => a.signatureOrder - b.signatureOrder),
    [members],
  );

  useEffect(() => {
    if (!activity) return;
    const def = buildDefaultInvitationConfig(activity, profile, members);
    setConfig(def);
    setWaEditedManually(false);
    setWaText(generateWhatsAppInvitationText(def, profile, waStyle));
  }, [activity, profile, members]);

  // Update generated WA text when config/style changes UNLESS user edited manually
  useEffect(() => {
    if (!activity || waEditedManually) return;
    setWaText(generateWhatsAppInvitationText(config, profile, waStyle));
  }, [activity, config, profile, waStyle, waEditedManually]);

  useEffect(() => {
    try {
      const dummy = new File([new Blob(['ok'])], 'test.pdf', { type: 'application/pdf' });
      setCanShareFile(
        typeof navigator !== 'undefined' &&
          typeof navigator.share === 'function' &&
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: [dummy] }),
      );
    } catch {
      setCanShareFile(false);
    }
  }, []);

  if (!activity) return null;

  function handleResetTemplate() {
    setWaEditedManually(false);
    setWaText(generateWhatsAppInvitationText(config, profile, waStyle));
  }

  async function handleCopyWa() {
    await navigator.clipboard.writeText(waText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  }

  function handleShareWaLink() {
    const url = `https://wa.me/?text=${encodeURIComponent(waText)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async function handleDownloadPdf() {
    if (!activity) return;
    setPdfBusy(true);
    try {
      const { blob, fileName } = await buildInvitationPdfBlob({
        config,
        profile,
        logoMedia,
        style: pdfStyle,
        activityDate: activity.startDate,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setPdfBusy(false);
    }
  }

  async function handleSharePdf() {
    if (!activity || !canShareFile) return;
    setPdfBusy(true);
    try {
      const { blob, fileName } = await buildInvitationPdfBlob({
        config,
        profile,
        logoMedia,
        style: pdfStyle,
        activityDate: activity.startDate,
      });
      const file = new File([blob], fileName, { type: 'application/pdf' });
      await navigator.share({
        title: `Undangan ${config.title}`,
        text: `Undangan kegiatan ${config.title} — ${profile?.name ?? 'Masjid'}`,
        files: [file],
      });
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Generator Undangan Resmi Kegiatan"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-xl bg-white border border-[#D5DCE4] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#F6F8FB] border-b border-[#D5DCE4] px-5 py-3.5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1565C0]">
              Generator Undangan Resmi DKM
            </p>
            <h3 className="text-base font-bold text-[#1E293B] truncate">{activity.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Generator Undangan"
            className="rounded-lg p-1.5 text-[#5B6B7C] hover:bg-[#ECEFF4] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: 2-Column Config + Output Tabs */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#D5DCE4]">
          {/* Left: Editable Config Fields */}
          <div className="lg:col-span-5 p-4 sm:p-5 space-y-3 bg-[#F6F8FB]/50">
            <p className="text-xs font-bold text-[#1E293B]">Detail Undangan (Dapat Disesuaikan)</p>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-semibold text-[#5B6B7C] mb-1">Tujuan Undangan</label>
                <input
                  type="text"
                  value={config.recipient}
                  onChange={(e) => setConfig((c) => ({ ...c, recipient: e.target.value }))}
                  className="w-full rounded-lg border border-[#D5DCE4] bg-white px-3 py-1.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-[#5B6B7C] mb-1">
                    No. Surat (Opsional)
                  </label>
                  <input
                    type="text"
                    value={config.letterNumber}
                    onChange={(e) => setConfig((c) => ({ ...c, letterNumber: e.target.value }))}
                    placeholder="Kosongkan jika tanpa nomor"
                    className="w-full rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#5B6B7C] mb-1">
                    Tanggal Hijriah (Opsional)
                  </label>
                  <input
                    type="text"
                    value={config.hijriDate}
                    onChange={(e) => setConfig((c) => ({ ...c, hijriDate: e.target.value }))}
                    placeholder="Mis. 12 Rajab 1448 H"
                    className="w-full rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#5B6B7C] mb-1">Hari &amp; Tanggal</label>
                <input
                  type="text"
                  value={config.dateLabel}
                  onChange={(e) => setConfig((c) => ({ ...c, dateLabel: e.target.value }))}
                  className="w-full rounded-lg border border-[#D5DCE4] bg-white px-3 py-1.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-[#5B6B7C] mb-1">Waktu</label>
                  <input
                    type="text"
                    value={config.timeLabel}
                    onChange={(e) => setConfig((c) => ({ ...c, timeLabel: e.target.value }))}
                    className="w-full rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#5B6B7C] mb-1">Pemateri / PJ</label>
                  <input
                    type="text"
                    value={config.speakerOrPic}
                    onChange={(e) => setConfig((c) => ({ ...c, speakerOrPic: e.target.value }))}
                    placeholder="Opsional"
                    className="w-full rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#5B6B7C] mb-1">Tempat / Lokasi</label>
                <input
                  type="text"
                  value={config.location}
                  onChange={(e) => setConfig((c) => ({ ...c, location: e.target.value }))}
                  className="w-full rounded-lg border border-[#D5DCE4] bg-white px-3 py-1.5"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#5B6B7C] mb-1">
                  Agenda / Catatan Tambahan
                </label>
                <textarea
                  rows={2}
                  value={config.agendaNotes}
                  onChange={(e) => setConfig((c) => ({ ...c, agendaNotes: e.target.value }))}
                  className="w-full rounded-lg border border-[#D5DCE4] bg-white px-3 py-1.5"
                />
              </div>

              {/* Penandatangan 1 & 2 */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block font-semibold text-[#5B6B7C] mb-1">
                    Penandatangan 1
                  </label>
                  {activeMembers.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        const m = activeMembers.find((x) => x.id === e.target.value);
                        if (m) {
                          setConfig((c) => ({
                            ...c,
                            signer1Name: m.name,
                            signer1Role: m.role,
                          }));
                        }
                      }}
                      className="w-full mb-1 rounded-lg border border-[#D5DCE4] bg-white px-2 py-1 text-[11px]"
                    >
                      <option value="">-- Pilih Pengurus --</option>
                      {activeMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.role})
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    type="text"
                    value={config.signer1Name}
                    onChange={(e) => setConfig((c) => ({ ...c, signer1Name: e.target.value }))}
                    placeholder="Nama Ketua DKM"
                    className="w-full rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#5B6B7C] mb-1">
                    Penandatangan 2
                  </label>
                  {activeMembers.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        const m = activeMembers.find((x) => x.id === e.target.value);
                        if (m) {
                          setConfig((c) => ({
                            ...c,
                            signer2Name: m.name,
                            signer2Role: m.role,
                          }));
                        }
                      }}
                      className="w-full mb-1 rounded-lg border border-[#D5DCE4] bg-white px-2 py-1 text-[11px]"
                    >
                      <option value="">-- Pilih Pengurus --</option>
                      {activeMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.role})
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    type="text"
                    value={config.signer2Name}
                    onChange={(e) => setConfig((c) => ({ ...c, signer2Name: e.target.value }))}
                    placeholder="Nama Sekretaris (opsional)"
                    className="w-full rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5"
                  />
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.includeContact}
                    onChange={(e) => setConfig((c) => ({ ...c, includeContact: e.target.checked }))}
                  />
                  <span>Sertakan kontak narahubung (CP) masjid</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.includePaymentInfo}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, includePaymentInfo: e.target.checked }))
                    }
                  />
                  <span>Sertakan info rekening/QRIS infaq kegiatan</span>
                </label>
              </div>
            </div>
          </div>

          {/* Right: Tabs (WhatsApp & PDF) */}
          <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col space-y-4">
            <div className="flex gap-2 border-b border-[#D5DCE4] pb-3">
              <button
                type="button"
                onClick={() => setActiveTab('wa')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  activeTab === 'wa'
                    ? 'bg-[#1565C0] text-white'
                    : 'bg-[#ECEFF4] text-[#1E293B]'
                }`}
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                <span>Chat WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('pdf')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  activeTab === 'pdf'
                    ? 'bg-[#1565C0] text-white'
                    : 'bg-[#ECEFF4] text-[#1E293B]'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Undangan PDF (A4)</span>
              </button>
            </div>

            {activeTab === 'wa' ? (
              <div className="flex-1 flex flex-col space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg border border-[#D5DCE4] bg-[#F6F8FB] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setWaStyle('formal')}
                      className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                        waStyle === 'formal' ? 'bg-white text-[#1565C0] shadow-2xs' : 'text-[#5B6B7C]'
                      }`}
                    >
                      Resmi (Formal DKM)
                    </button>
                    <button
                      type="button"
                      onClick={() => setWaStyle('broadcast')}
                      className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                        waStyle === 'broadcast' ? 'bg-white text-[#1565C0] shadow-2xs' : 'text-[#5B6B7C]'
                      }`}
                    >
                      Ringkas (Broadcast)
                    </button>
                  </div>

                  {waEditedManually && (
                    <button
                      type="button"
                      onClick={handleResetTemplate}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1565C0] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset ke Template</span>
                    </button>
                  )}
                </div>

                {waEditedManually && (
                  <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                    Teks telah dimodifikasi manual. Klik &quot;Reset ke Template&quot; bila ingin menyinkronkan ulang dari form kiri.
                  </p>
                )}

                <textarea
                  value={waText}
                  onChange={(e) => {
                    setWaEditedManually(true);
                    setWaText(e.target.value);
                  }}
                  rows={14}
                  className="w-full flex-1 rounded-xl border border-[#D5DCE4] bg-[#F6F8FB] p-3.5 text-xs leading-relaxed text-[#1E293B] focus:border-[#1565C0] focus:outline-none"
                />

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyWa()}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#1565C0] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0D47A1] cursor-pointer"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span>{copied ? 'Teks WA Tersalin!' : 'Salin Teks WA'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShareWaLink}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D5DCE4] bg-white px-4 py-2.5 text-xs font-semibold text-[#1E293B] hover:bg-[#ECEFF4] cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5 text-[#0F5C4C]" />
                    <span>Bagikan ke WhatsApp</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[#1E293B]">Pilih Gaya Visual PDF (A4)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setPdfStyle('official')}
                      className={`rounded-xl border p-3 text-left cursor-pointer ${
                        pdfStyle === 'official'
                          ? 'border-[#1565C0] bg-[#1565C0]/8'
                          : 'border-[#D5DCE4] bg-white'
                      }`}
                    >
                      <p className="font-bold text-[#1E293B]">Surat Resmi Siap Cetak</p>
                      <p className="mt-0.5 text-[11px] text-[#5B6B7C]">
                        Latar putih hemat tinta dengan Kop Surat Masjid &amp; garis pembatas ganda.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfStyle('digital')}
                      className={`rounded-xl border p-3 text-left cursor-pointer ${
                        pdfStyle === 'digital'
                          ? 'border-[#1565C0] bg-[#1565C0]/8'
                          : 'border-[#D5DCE4] bg-white'
                      }`}
                    >
                      <p className="font-bold text-[#1E293B]">Undangan Digital (Makkah–Madinah)</p>
                      <p className="mt-0.5 text-[11px] text-[#5B6B7C]">
                        Latar marmer hangat #FAF8F3 dengan bingkai garis emas #B68D40.
                      </p>
                    </button>
                  </div>

                  {/* Mini Preview */}
                  <div
                    className={`rounded-xl border p-4 text-xs space-y-2 ${
                      pdfStyle === 'digital'
                        ? 'bg-[#FAF8F3] border-[#B68D40]/60'
                        : 'bg-white border-[#D5DCE4]'
                    }`}
                  >
                    <div className="border-b-2 border-[#0F5C4C] pb-2">
                      <p className="font-bold text-[#0F5C4C]">
                        {(profile?.name ?? 'DEWAN KEMAKMURAN MASJID').toUpperCase()}
                      </p>
                      {profile?.address && (
                        <p className="text-[11px] text-[#5B6B7C]">{profile.address}</p>
                      )}
                    </div>
                    <p className="font-semibold text-[#1E293B]">
                      Perihal: Undangan {config.title}
                    </p>
                    <p className="text-[#5B6B7C]">
                      Kepada Yth. <strong className="text-[#1E293B]">{config.recipient}</strong>
                    </p>
                    <div className="rounded-lg bg-white/80 border-l-4 border-[#B68D40] p-2.5 space-y-1 text-[11px]">
                      <p>
                        <strong>Tanggal:</strong> {config.dateLabel}
                      </p>
                      <p>
                        <strong>Waktu:</strong> {config.timeLabel}
                      </p>
                      <p>
                        <strong>Tempat:</strong> {config.location}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={pdfBusy}
                    onClick={() => void handleDownloadPdf()}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#1565C0] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0D47A1] disabled:opacity-50 cursor-pointer"
                  >
                    <FileDown className="h-4 w-4" />
                    <span>{pdfBusy ? 'Menyusun PDF...' : 'Unduh PDF'}</span>
                  </button>
                  {canShareFile && (
                    <button
                      type="button"
                      disabled={pdfBusy}
                      onClick={() => void handleSharePdf()}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D5DCE4] bg-white px-4 py-2.5 text-xs font-semibold text-[#1E293B] hover:bg-[#ECEFF4] disabled:opacity-50 cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5 text-[#1565C0]" />
                      <span>Bagikan PDF</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
