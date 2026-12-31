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
            stroke="#1565C0"
            strokeWidth="0.7"
            strokeOpacity="0.14"
          />
        </pattern>
      </defs>
      <rect width="240" height="120" fill="url(#mp-lattice)" />
    </svg>
  );
}

export function MosqueDomeBadge({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <div
      className={`flex items-center justify-center rounded-xl bg-gradient-to-b from-[#1976D2] to-[#1565C0] text-white border border-[#0D47A1]/40 shadow-xs ${className}`}
    >
      <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
        <path
          d="M16 5C12.5 8.5 10 12 10 16.5V25H22V16.5C22 12 19.5 8.5 16 5Z"
          fill="currentColor"
        />
        <path
          d="M13.5 25V19.5C13.5 18.12 14.62 17 16 17C17.38 17 18.5 18.12 18.5 19.5V25H13.5Z"
          fill="#1565C0"
        />
        <circle cx="16" cy="12" r="1.4" fill="#90CAF9" />
        <path d="M7 25H25" stroke="#90CAF9" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </div>
  );
}
