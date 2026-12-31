import { useRef, useState, type ChangeEvent } from 'react';
import { Upload, AlertCircle } from 'lucide-react';
import { validateMediaFile } from '../../services/mediaService';

interface MediaAttachmentPickerProps {
  label: string;
  helperText?: string;
  onFileAccepted: (file: File) => void | Promise<void>;
  disabled?: boolean;
}

export function MediaAttachmentPicker({
  label,
  helperText = 'Format JPG, PNG, atau WEBP. Maksimal 5 MB.',
  onFileAccepted,
  disabled = false,
}: MediaAttachmentPickerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validation = validateMediaFile(file);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    try {
      setBusy(true);
      await onFileAccepted(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan lampiran.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[#1E293B]">{label}</p>
          <p className="text-[11px] text-[#5B6B7C]">{helperText}</p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
          disabled={disabled || busy}
        />

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled || busy}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#1976D2]/60 bg-[#F6F8FB] px-3 py-2 text-xs font-semibold text-[#1565C0] hover:bg-[#ECEFF4] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Upload className="h-3.5 w-3.5 text-[#1565C0]" aria-hidden="true" />
          <span>{busy ? 'Memproses...' : 'Pilih Foto'}</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
