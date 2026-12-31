import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, WifiOff, X } from 'lucide-react';

export function PwaStatusBanner() {
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (!isOffline && !needRefresh) return null;

  return (
    <div className="fixed bottom-20 md:bottom-5 right-4 left-4 md:left-auto md:max-w-sm z-40 space-y-2">
      {isOffline && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 shadow-md"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>Mode Offline aktif — pencatatan lokal tetap berjalan normal.</span>
        </div>
      )}

      {needRefresh && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#B68D40]/60 bg-[#0F5C4C] px-4 py-3 text-xs text-white shadow-lg"
        >
          <span className="font-medium">Pembaruan Mosque Peace tersedia</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void updateServiceWorker(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#FAF8F3] px-2.5 py-1.5 font-semibold text-[#0F5C4C] hover:bg-white cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Muat ulang</span>
            </button>
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              aria-label="Tutup pemberitahuan pembaruan"
              className="rounded-lg p-1 text-white/80 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
