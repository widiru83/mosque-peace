import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Building2, Users, Trash2, CheckCircle2, AlertCircle, PenTool, Sparkles, Eye } from 'lucide-react';
import { db } from '../db/database';
import {
  saveCommitteeMember,
  softDeleteCommitteeMember,
  updateMosqueProfile,
} from '../services/profileService';
import { saveMediaFile, softDeleteMediaFile } from '../services/mediaService';
import { isSplashEnabled, setSplashEnabled } from '../config/splash';
import type { CommitteeRole } from '../types/domain';
import { PageHeader } from '../components/layout/PageHeader';
import { MediaAttachmentPicker } from '../components/common/MediaAttachmentPicker';
import { MediaThumbnail } from '../components/common/MediaThumbnail';

const ROLES: CommitteeRole[] = [
  'Ketua DKM',
  'Sekretaris',
  'Bendahara',
  'Koordinator',
  'Penandatangan',
];

interface SettingsPageProps {
  onPreviewSplash?: () => void;
}

export function SettingsPage({ onPreviewSplash }: SettingsPageProps) {
  const profiles = useLiveQuery(() => db.mosqueProfile.toArray(), [], []);
  const members = useLiveQuery(() => db.committeeMembers.orderBy('signatureOrder').toArray(), [], []);
  const logoMedia = useLiveQuery(
    () => db.mediaFiles.where('kind').equals('logo').toArray(),
    [],
    [],
  );

  const profile = useMemo(() => profiles.find((p) => !p.deletedAt), [profiles]);
  const activeMembers = useMemo(() => members.filter((m) => !m.deletedAt), [members]);
  const activeLogos = useMemo(() => logoMedia.filter((m) => !m.deletedAt), [logoMedia]);

  // Mosque profile form state
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [bankAccountInfo, setBankAccountInfo] = useState('');
  const [qrisInfo, setQrisInfo] = useState('');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  // Committee member form state
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<CommitteeRole>('Ketua DKM');
  const [memberPhone, setMemberPhone] = useState('');
  const [isSigner, setIsSigner] = useState(true);
  const [signatureOrder, setSignatureOrder] = useState(1);
  const [memberMsg, setMemberMsg] = useState<string | null>(null);
  const [splashOn, setSplashOn] = useState(() => isSplashEnabled());

  useEffect(() => {
    if (!profile) return;
    setName(profile.name);
    setAddress(profile.address);
    setContactPhone(profile.contactPhone);
    setContactEmail(profile.contactEmail ?? '');
    setBankAccountInfo(profile.bankAccountInfo ?? '');
    setQrisInfo(profile.qrisInfo ?? '');
  }, [profile]);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setProfileErr(null);
    setProfileMsg(null);
    try {
      await updateMosqueProfile({
        id: profile.id,
        name,
        address,
        contactPhone,
        contactEmail,
        bankAccountInfo,
        qrisInfo,
      });
      setProfileMsg('Profil masjid berhasil diperbarui.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    }
  }

  async function handleAddMember(e: FormEvent) {
    e.preventDefault();
    setMemberMsg(null);
    await saveCommitteeMember({
      name: memberName,
      role: memberRole,
      isActive: true,
      isSigner,
      signatureOrder,
      phone: memberPhone,
    });
    setMemberName('');
    setMemberPhone('');
    setSignatureOrder((prev) => prev + 1);
    setMemberMsg('Pengurus DKM berhasil ditambahkan.');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Identitas & Tata Kelola"
        title="Profil Masjid & Pengurus DKM"
        description="Atur identitas masjid, rekening/QRIS resmi, logo masjid (IndexedDB mediaFiles), serta struktur pengurus dan penandatangan laporan."
      />

      {/* Profil Masjid + Logo */}
      <section className="rounded-2xl bg-white border border-[#E3DDD0] p-5 sm:p-6 shadow-2xs space-y-5">
        <h3 className="text-sm font-semibold text-[#1C2421] flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[#7E5E22]" aria-hidden="true" />
          <span>Profil Masjid &amp; Info Pembayaran</span>
        </h3>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="mp-name" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Nama Masjid
              </label>
              <input
                id="mp-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-[#E3DDD0] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="mp-phone" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Kontak Telepon / WhatsApp
              </label>
              <input
                id="mp-phone"
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD0] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="mp-addr" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Alamat Lengkap
              </label>
              <input
                id="mp-addr"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD0] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="mp-bank" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Info Rekening Bank
              </label>
              <input
                id="mp-bank"
                type="text"
                value={bankAccountInfo}
                onChange={(e) => setBankAccountInfo(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD0] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="mp-qris" className="block text-xs font-semibold text-[#1C2421] mb-1.5">
                Info QRIS
              </label>
              <input
                id="mp-qris"
                type="text"
                value={qrisInfo}
                onChange={(e) => setQrisInfo(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD0] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {profileErr && (
            <div role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{profileErr}</span>
            </div>
          )}

          {profileMsg && (
            <div className="flex items-center gap-2 rounded-xl bg-[#0F5C4C]/10 border border-[#0F5C4C]/30 px-3.5 py-2.5 text-xs text-[#0F5C4C] font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{profileMsg}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-[#0F5C4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B493C] cursor-pointer"
            >
              Simpan Profil Masjid
            </button>
          </div>
        </form>

        {/* Logo Masjid */}
        {profile && (
          <div className="rounded-xl bg-[#FAF8F3] border border-[#E3DDD0] p-4 space-y-3">
            <MediaAttachmentPicker
              label="Logo Masjid"
              helperText="Disimpan ke IndexedDB (mediaFiles) sebagai logo. Maksimal 5 MB (JPG/PNG/WEBP)."
              onFileAccepted={async (file) => {
                const media = await saveMediaFile({
                  kind: 'logo',
                  linkedEntityId: profile.id,
                  file,
                  caption: `Logo ${profile.name}`,
                });
                await updateMosqueProfile({
                  id: profile.id,
                  name,
                  address,
                  contactPhone,
                  contactEmail,
                  bankAccountInfo,
                  qrisInfo,
                  logoBlobId: media.id,
                });
              }}
            />

            {activeLogos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {activeLogos.map((logo) => (
                  <MediaThumbnail
                    key={logo.id}
                    media={logo}
                    compact
                    onRemove={(id) => void softDeleteMediaFile(id)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Struktur Pengurus & Penandatangan */}
      <section className="rounded-2xl bg-white border border-[#E3DDD0] p-5 sm:p-6 shadow-2xs space-y-5">
        <h3 className="text-sm font-semibold text-[#1C2421] flex items-center gap-2">
          <Users className="h-4 w-4 text-[#7E5E22]" aria-hidden="true" />
          <span>Struktur Pengurus DKM &amp; Penandatangan ({activeMembers.length})</span>
        </h3>

        <form onSubmit={handleAddMember} className="rounded-xl bg-[#FAF8F3] border border-[#E3DDD0] p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder="Nama lengkap pengurus"
              required
              className="rounded-xl border border-[#E3DDD0] bg-white px-3 py-2 text-sm"
            />
            <select
              value={memberRole}
              onChange={(e) => setMemberRole(e.target.value as CommitteeRole)}
              className="rounded-xl border border-[#E3DDD0] bg-white px-3 py-2 text-sm"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={memberPhone}
              onChange={(e) => setMemberPhone(e.target.value)}
              placeholder="No. HP (opsional)"
              className="rounded-xl border border-[#E3DDD0] bg-white px-3 py-2 text-sm"
            />
            <div className="flex items-center gap-2">
              <label className="text-xs text-[#53605B]">Urutan TTD:</label>
              <input
                type="number"
                min={1}
                value={signatureOrder}
                onChange={(e) => setSignatureOrder(Number(e.target.value) || 1)}
                className="w-16 rounded-xl border border-[#E3DDD0] bg-white px-2.5 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1C2421] cursor-pointer">
              <input
                type="checkbox"
                checked={isSigner}
                onChange={(e) => setIsSigner(e.target.checked)}
                className="rounded border-[#E3DDD0] text-[#0F5C4C]"
              />
              <span>Berhak menjadi penandatangan laporan</span>
            </label>

            <button
              type="submit"
              className="rounded-xl bg-[#0F5C4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B493C] cursor-pointer"
            >
              Tambah Pengurus
            </button>
          </div>

          {memberMsg && (
            <p className="text-xs text-[#0F5C4C] font-medium">{memberMsg}</p>
          )}
        </form>

        <div className="space-y-2">
          {activeMembers.length === 0 ? (
            <p className="text-xs text-[#53605B] py-3 text-center">
              Belum ada pengurus DKM terdaftar.
            </p>
          ) : (
            activeMembers.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF8F3] border border-[#E3DDD0] px-4 py-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#1C2421]">{m.name}</span>
                    <span className="rounded-md bg-white border border-[#E3DDD0] px-2 py-0.5 text-[11px] font-semibold text-[#7E5E22]">
                      {m.role}
                    </span>
                    {m.isSigner && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#0F5C4C]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0F5C4C]">
                        <PenTool className="h-3 w-3" aria-hidden="true" />
                        Penandatangan #{m.signatureOrder}
                      </span>
                    )}
                  </div>
                  {m.phone && <p className="text-xs text-[#53605B] mt-0.5">{m.phone}</p>}
                </div>

                <button
                  type="button"
                  onClick={() => void softDeleteCommitteeMember(m.id)}
                  aria-label={`Hapus ${m.name}`}
                  className="rounded-lg p-1.5 text-[#53605B] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Pengaturan Tampilan Splash Screen */}
      <section className="rounded-2xl bg-[#F2EFE9] border border-[#E3DDD0] p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#1C2421] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#7E5E22]" aria-hidden="true" />
              <span>Splash Screen Pembuka (Makkah &amp; Madinah)</span>
            </h3>
            <p className="mt-1 text-xs text-[#53605B]">
              Tampil satu kali per sesi saat aplikasi dibuka dengan nama masjid dinamis.
            </p>
          </div>

          {onPreviewSplash && (
            <button
              type="button"
              onClick={onPreviewSplash}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#B68D40]/60 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F5C4C] hover:bg-[#FAF8F3] cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-[#7E5E22]" aria-hidden="true" />
              <span>Lihat Preview Splash Screen</span>
            </button>
          )}
        </div>

        <label className="inline-flex items-center gap-2.5 text-xs font-medium text-[#1C2421] cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={splashOn}
            onChange={(e) => {
              const next = e.target.checked;
              setSplashOn(next);
              setSplashEnabled(next);
            }}
            className="rounded border-[#E3DDD0] text-[#0F5C4C]"
          />
          <span>Tampilkan Splash Screen saat membuka aplikasi</span>
        </label>
      </section>
    </div>
  );
}
