/**
 * Subtle Makkah & Madinah geometric star/dome lattice ornament.
 * Designed with low opacity and pointer-events-none so tables and forms remain crisp.
 */
export function IslamicGeometricAccent({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      viewBox="0 0 240 120"
      fill="none"
    >
      <defs>
        <pattern id="mp-lattice" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
          <path
            d="M20 2 L25 15 L38 20 L25 25 L20 38 L15 25 L2 20 L15 15 Z"
            stroke="#B68D40"
            strokeWidth="0.8"
            strokeOpacity="0.22"
          />
          <circle cx="20" cy="20" r="4" stroke="#0F5C4C" strokeWidth="0.7" strokeOpacity="0.16" />
        </pattern>
      </defs>
      <rect width="240" height="120" fill="url(#mp-lattice)" />
    </svg>
  );
}

export function MosqueDomeBadge({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <div
      className={`flex items-center justify-center rounded-xl bg-[#0F5C4C] text-[#FAF8F3] border border-[#B68D40]/60 shadow-xs ${className}`}
    >
      <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
        <path
          d="M16 5C12.5 8.5 10 12 10 16.5V25H22V16.5C22 12 19.5 8.5 16 5Z"
          fill="currentColor"
        />
        <path d="M13.5 25V19.5C13.5 18.12 14.62 17 16 17C17.38 17 18.5 18.12 18.5 19.5V25H13.5Z" fill="#0F5C4C" />
        <circle cx="16" cy="12" r="1.4" fill="#B68D40" />
        <path d="M7 25H25" stroke="#B68D40" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </div>
  );
}
