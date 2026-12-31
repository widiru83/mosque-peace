import { db } from '../db/database';
import { getLocalDeviceId } from '../db/deviceContext';
import { createSyncMetadata, markTombstone } from '../db/syncHelpers';
import type { AuditLog, MediaFile, MediaKind } from '../types/domain';

export const MAX_MEDIA_BYTES = 5 * 1024 * 1024; // 5 MB hard limit
export const ALLOWED_MEDIA_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type MediaValidationResult =
  | { ok: true }
  | { ok: false; error: string };

export function validateMediaFile(file: {
  size: number;
  type: string;
  name: string;
}): MediaValidationResult {
  if (!ALLOWED_MEDIA_MIME_TYPES.includes(file.type as (typeof ALLOWED_MEDIA_MIME_TYPES)[number])) {
    return {
      ok: false,
      error: `Format "${file.name}" tidak didukung (${file.type || 'tidak diketahui'}). Hanya menerima JPG, PNG, atau WEBP.`,
    };
  }

  if (file.size > MAX_MEDIA_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return {
      ok: false,
      error: `Ukuran file "${file.name}" (${sizeMb} MB) melebihi batas maksimal 5 MB.`,
    };
  }

  if (file.size <= 0) {
    return {
      ok: false,
      error: `File "${file.name}" kosong dan tidak dapat disimpan.`,
    };
  }

  return { ok: true };
}

export async function computeSha256(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(hashBuffer);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Generates a lightweight WebP/JPEG thumbnail data URL for smooth UI previews
 * without decoding full-resolution blobs on every render.
 */
export async function createThumbnailDataUrl(blob: Blob, maxWidth = 360): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / (img.width || maxWidth));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas context tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/webp', 0.78);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal membaca gambar untuk thumbnail.'));
    };
    img.src = objectUrl;
  });
}

export interface SaveMediaInput {
  kind: MediaKind;
  linkedEntityId: string;
  file: File;
  caption?: string;
  actorName?: string;
}

export async function saveMediaFile(input: SaveMediaInput): Promise<MediaFile> {
  const validation = validateMediaFile(input.file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const deviceId = await getLocalDeviceId();
  const sha256 = await computeSha256(input.file);
  const media: MediaFile = {
    ...createSyncMetadata(deviceId),
    kind: input.kind,
    linkedEntityId: input.linkedEntityId,
    fileName: input.file.name,
    mimeType: input.file.type,
    sizeBytes: input.file.size,
    sha256,
    blob: input.file,
    caption: input.caption?.trim() || '',
  };

  const log: AuditLog = {
    ...createSyncMetadata(deviceId),
    entityType: 'mediaFile',
    entityId: media.id,
    action: 'create',
    actorName: input.actorName || 'Pengurus DKM',
    summary: `Unggah lampiran ${input.kind}: ${input.file.name} (${(input.file.size / 1024).toFixed(0)} KB).`,
  };

  await db.transaction('rw', [db.mediaFiles, db.auditLogs], async () => {
    await db.mediaFiles.add(media);
    await db.auditLogs.add(log);
  });

  return media;
}

export async function softDeleteMediaFile(id: string, actorName = 'Pengurus DKM'): Promise<void> {
  const deviceId = await getLocalDeviceId();
  await db.transaction('rw', [db.mediaFiles, db.auditLogs], async () => {
    const existing = await db.mediaFiles.get(id);
    if (!existing || existing.deletedAt) return;
    await db.mediaFiles.put(markTombstone(existing, deviceId));
    await db.auditLogs.add({
      ...createSyncMetadata(deviceId),
      entityType: 'mediaFile',
      entityId: id,
      action: 'soft_delete',
      actorName,
      summary: `Hapus lampiran ${existing.fileName} (soft delete).`,
    });
  });
}
