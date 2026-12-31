import { useEffect, useState } from 'react';
import { SPLASH_CONFIG } from '../config/splash';
import { MosqueDomeBadge } from '../theme/IslamicPattern';

interface SplashScreenProps {
  dbReady: boolean;
  mosqueName?: string | null;
  onComplete: () => void;
  isPreview?: boolean;
}

export function SplashScreen({
  dbReady,
  mosqueName,
  onComplete,
  isPreview = false,
}: SplashScreenProps) {
  const [minElapsed, setMinElapsed] = useState(false);
  const [maxElapsed, setMaxElapsed] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // Minimum display timer (~1.8s) and hard cap (~2.2s)
  useEffect(() => {
    const minTimer = window.setTimeout(() => setMinElapsed(true), SPLASH_CONFIG.minDurationMs);
    const maxTimer = window.setTimeout(() => setMaxElapsed(true), SPLASH_CONFIG.maxDurationMs);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, []);

  // Dismiss via Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setLeaving(true);
        window.setTimeout(onComplete, 180);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onComplete]);

  // Auto-complete when min duration elapsed + DB ready, or when max cap reached
  useEffect(() => {
    if (leaving) return;
    if ((minElapsed && dbReady) || maxElapsed) {
      setLeaving(true);
      const fadeTimer = window.setTimeout(onComplete, 220);
      return () => window.clearTimeout(fadeTimer);
    }
  }, [minElapsed, dbReady, maxElapsed, leaving, onComplete]);

  function handleSkip() {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(onComplete, 150);
  }

  const subtitle = mosqueName?.trim() || SPLASH_CONFIG.fallbackSubtitle;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Splash Screen Mosque Peace"
      onClick={handleSkip}
      className={`fixed inset-0 z-50 h-dvh w-screen overflow-hidden select-none bg-[#FAF8F3] text-[#1C2421] flex flex-col justify-between cursor-pointer transition-opacity duration-200 ${
        leaving ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Fullscreen Haramain Artwork Layer */}
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-[#FAF8F3] via-[#F2EFE9] to-[#FAF8F3]">
        <img
          src={SPLASH_CONFIG.imageSrc}
          alt={SPLASH_CONFIG.imageAlt}
          className="h-full w-full object-cover object-center motion-safe:animate-[mp-splash-bg_2.2s_ease-out_forwards]"
        />
        {/* Soft Marble Bottom Gradient for crisp text contrast */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#FAF8F3] via-[#FAF8F3]/75 via-30% to-transparent"
        />
      </div>

      {/* Top Subtle Pill */}
      <div className="relative z-10 flex justify-center pt-[max(1.25rem,env(safe-area-inset-top))] px-4">
        <span className="rounded-full bg-[#FAF8F3]/85 backdrop-blur-xs border border-[#B68D40]/45 px-3.5 py-1 text-[11px] font-semibold tracking-wider uppercase text-[#7E5E22] shadow-2xs">
          {isPreview ? 'Preview Splash Screen' : 'Makkah & Madinah Edition'}
        </span>
      </div>

      {/* Bottom Brand, Dynamic Mosque Subtitle & Gold Progress Bar */}
      <div className="relative z-10 w-full max-w-md mx-auto px-6 pb-[max(2rem,env(safe-area-inset-bottom))] text-center flex flex-col items-center">
        <div className="motion-safe:animate-[mp-splash-emblem_650ms_ease-out_forwards]">
          <MosqueDomeBadge className="h-14 w-14 mx-auto shadow-md" />
        </div>

        <h1 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight text-[#1C2421]">
          Mosque Peace
        </h1>
        <p className="mt-1.5 text-sm font-medium text-[#0F5C4C] max-w-xs line-clamp-2">
          {subtitle}
        </p>

        {/* Thin Gold Progress Indicator */}
        <div className="mt-6 w-48 h-1 rounded-full bg-[#E3DDD0] overflow-hidden">
          <div className="h-full bg-[#B68D40] rounded-full motion-safe:animate-[mp-splash-bar_1.8s_ease-in-out_forwards] motion-reduce:w-full" />
        </div>

        <p className="mt-3 text-[11px] text-[#53605B]">Ketuk untuk lewati</p>
      </div>
    </div>
  );
}
