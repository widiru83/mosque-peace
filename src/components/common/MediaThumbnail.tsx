import { useEffect, useState } from 'react';
import { Trash2, Image as ImageIcon } from 'lucide-react';
import type { MediaFile } from '../../types/domain';
import { createThumbnailDataUrl } from '../../services/mediaService';

interface MediaThumbnailProps {
  media: MediaFile;
  onRemove?: (id: string) => void;
  compact?: boolean;
}

export function MediaThumbnail({ media, onRemove, compact = false }: MediaThumbnailProps) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let fallbackUrl: string | null = null;

    async function buildPreview() {
      try {
        const thumb = await createThumbnailDataUrl(media.blob, compact ? 180 : 360);
        if (active) setSrc(thumb);
      } catch {
        fallbackUrl = URL.createObjectURL(media.blob);
        if (active) setSrc(fallbackUrl);
      }
    }

    void buildPreview();

    return () => {
      active = false;
      if (fallbackUrl) URL.revokeObjectURL(fallbackUrl);
    };
  }, [media.blob, compact]);

  const sizeKb = Math.max(1, Math.round(media.sizeBytes / 1024));

  return (
    <div className="group relative rounded-xl border border-[#E3DDD0] bg-[#FAF8F3] overflow-hidden">
      <div className={`${compact ? 'h-20' : 'h-32'} w-full bg-[#F2EFE9] flex items-center justify-center overflow-hidden`}>
        {src ? (
          <img
            src={src}
            alt={media.caption || media.fileName}
            className="h-full w-full object-cover"
          />
        ) : (
          <ImageIcon className="h-6 w-6 text-[#53605B]/50" aria-hidden="true" />
        )}
      </div>

      <div className="px-2.5 py-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-[#1C2421]">
            {media.caption || media.fileName}
          </p>
          <p className="text-[11px] text-[#53605B] tabular-nums">{sizeKb} KB</p>
        </div>

        {onRemove && (
          <button
            type="button"
            onClick={() => onRemove(media.id)}
            aria-label={`Hapus ${media.fileName}`}
            className="shrink-0 rounded-lg p-1.5 text-[#53605B] hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
