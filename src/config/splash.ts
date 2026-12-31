import haramainSplashAsset from '../assets/haramain-splash.svg';

/**
 * Konfigurasi terpusat Splash Screen Mosque Peace.
 * Untuk menukar gambar kustom (WebP/PNG/SVG), cukup letakkan file di `src/assets/`
 * dan ubah import `haramainSplashAsset` di atas.
 */
export const SPLASH_CONFIG = {
  imageSrc: haramainSplashAsset,
  imageAlt: 'Ilustrasi Masjidil Haram Makkah dan Masjid Nabawi Madinah',
  minDurationMs: 1800,
  maxDurationMs: 2200,
  fallbackSubtitle: 'Tata Kelola Keuangan Masjid yang Amanah',
  sessionKey: 'mosque_peace_splash_shown_v1',
  preferenceKey: 'mosque_peace_splash_enabled_v1',
} as const;

export function isSplashEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(SPLASH_CONFIG.preferenceKey);
    if (raw === null) return true; // Default: Aktif
    return raw === 'true';
  } catch {
    return true;
  }
}

export function setSplashEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SPLASH_CONFIG.preferenceKey, String(enabled));
  } catch {
    // Abaikan jika storage penuh
  }
}

export function hasSeenSplashThisSession(): boolean {
  try {
    return window.sessionStorage.getItem(SPLASH_CONFIG.sessionKey) === '1';
  } catch {
    return false;
  }
}

export function markSplashSeenThisSession(): void {
  try {
    window.sessionStorage.setItem(SPLASH_CONFIG.sessionKey, '1');
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}
