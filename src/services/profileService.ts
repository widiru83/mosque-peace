import { db } from '../db/database';
import { getLocalDeviceId } from '../db/deviceContext';
import { bumpSyncMetadata, createSyncMetadata, markTombstone } from '../db/syncHelpers';
import type { CommitteeMember, CommitteeRole, MosqueProfile } from '../types/domain';

export interface UpdateMosqueProfileInput {
  id: string;
  name: string;
  address: string;
  contactPhone: string;
  contactEmail?: string;
  bankAccountInfo?: string;
  qrisInfo?: string;
  logoBlobId?: string | null;
}

export async function updateMosqueProfile(
  input: UpdateMosqueProfileInput,
  actorName = 'Pengurus DKM',
): Promise<MosqueProfile> {
  const deviceId = await getLocalDeviceId();

  return db.transaction('rw', [db.mosqueProfile, db.auditLogs], async () => {
    const existing = await db.mosqueProfile.get(input.id);
    if (!existing || existing.deletedAt) {
      throw new Error('Profil masjid tidak ditemukan.');
    }

    const updated: MosqueProfile = {
      ...bumpSyncMetadata(existing, deviceId),
      name: input.name.trim() || existing.name,
      address: input.address.trim(),
      contactPhone: input.contactPhone.trim(),
      contactEmail: input.contactEmail?.trim() || '',
      bankAccountInfo: input.bankAccountInfo?.trim() || '',
      qrisInfo: input.qrisInfo?.trim() || '',
      logoBlobId: input.logoBlobId !== undefined ? input.logoBlobId : existing.logoBlobId,
    };

    await db.mosqueProfile.put(updated);
    await db.auditLogs.add({
      ...createSyncMetadata(deviceId),
      entityType: 'mosqueProfile',
      entityId: updated.id,
      action: 'update',
      actorName,
      summary: `Perbarui profil masjid (${updated.name}).`,
    });

    return updated;
  });
}

export interface SaveCommitteeMemberInput {
  id?: string;
  name: string;
  role: CommitteeRole;
  isActive: boolean;
  isSigner: boolean;
  signatureOrder: number;
  phone?: string;
}

export async function saveCommitteeMember(
  input: SaveCommitteeMemberInput,
  actorName = 'Pengurus DKM',
): Promise<CommitteeMember> {
  if (!input.name.trim()) {
    throw new Error('Nama pengurus wajib diisi.');
  }
  const deviceId = await getLocalDeviceId();

  return db.transaction('rw', [db.committeeMembers, db.auditLogs], async () => {
    if (input.id) {
      const existing = await db.committeeMembers.get(input.id);
      if (!existing || existing.deletedAt) {
        throw new Error('Data pengurus tidak ditemukan.');
      }
      const updated: CommitteeMember = {
        ...bumpSyncMetadata(existing, deviceId),
        name: input.name.trim(),
        role: input.role,
        isActive: input.isActive,
        isSigner: input.isSigner,
        signatureOrder: Math.max(1, Math.trunc(input.signatureOrder)),
        phone: input.phone?.trim() || '',
      };
      await db.committeeMembers.put(updated);
      await db.auditLogs.add({
        ...createSyncMetadata(deviceId),
        entityType: 'committeeMember',
        entityId: updated.id,
        action: 'update',
        actorName,
        summary: `Perbarui pengurus: ${updated.name} (${updated.role}).`,
      });
      return updated;
    }

    const created: CommitteeMember = {
      ...createSyncMetadata(deviceId),
      name: input.name.trim(),
      role: input.role,
      isActive: input.isActive,
      isSigner: input.isSigner,
      signatureOrder: Math.max(1, Math.trunc(input.signatureOrder)),
      phone: input.phone?.trim() || '',
    };
    await db.committeeMembers.add(created);
    await db.auditLogs.add({
      ...createSyncMetadata(deviceId),
      entityType: 'committeeMember',
      entityId: created.id,
      action: 'create',
      actorName,
      summary: `Tambah pengurus: ${created.name} (${created.role}).`,
    });
    return created;
  });
}

export async function softDeleteCommitteeMember(
  id: string,
  actorName = 'Pengurus DKM',
): Promise<void> {
  const deviceId = await getLocalDeviceId();
  await db.transaction('rw', [db.committeeMembers, db.auditLogs], async () => {
    const existing = await db.committeeMembers.get(id);
    if (!existing || existing.deletedAt) return;
    await db.committeeMembers.put(markTombstone(existing, deviceId));
    await db.auditLogs.add({
      ...createSyncMetadata(deviceId),
      entityType: 'committeeMember',
      entityId: id,
      action: 'soft_delete',
      actorName,
      summary: `Nonaktifkan/hapus pengurus: ${existing.name}.`,
    });
  });
}
