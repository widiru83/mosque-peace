import { ShieldAlert, ExternalLink } from 'lucide-react';
import { ALLOWED_HOSTNAME, ALLOWED_PATH_PREFIX, type DomainAccessResult } from './domainGuard';

interface DomainGuardScreenProps {
  result: DomainAccessResult;
}

export function DomainGuardScreen({ result }: DomainGuardScreenProps) {
  const officialUrl = `https://${ALLOWED_HOSTNAME}${ALLOWED_PATH_PREFIX}/`;

  return (
    <main className="min-h-screen bg-[#F6F8FB] text-[#1E293B] flex items-center justify-center p-4">
      <section className="relative w-full max-w-md rounded-xl border border-[#1976D2]/40 bg-white p-6 sm:p-8 shadow-sm overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#1565C0] via-[#1976D2] to-[#1565C0]"
        />

        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-[#1565C0]/10 border border-[#1976D2]/35 text-[#1565C0]">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </div>

          <p className="text-xs font-semibold uppercase tracking-wider text-[#1565C0]">
            Perlindungan Domain Mosque Peace
          </p>
          <h1 className="mt-1.5 text-xl font-bold text-[#1E293B]">
            Akses Domain Tidak Diizinkan
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#5B6B7C]">
            Aplikasi ini hanya dapat dijalankan pada alamat resmi{' '}
            <span className="font-semibold text-[#1E293B]">
              {ALLOWED_HOSTNAME}
              {ALLOWED_PATH_PREFIX}
            </span>{' '}
            untuk menjaga keamanan data dan integritas aplikasi masjid.
          </p>

          <div className="mt-5 w-full rounded-xl bg-[#ECEFF4] border border-[#D5DCE4] px-4 py-3 text-left text-xs text-[#5B6B7C] space-y-1">
            <div>
              <span className="font-medium text-[#1E293B]">Host saat ini:</span>{' '}
              <code className="font-mono">{result.hostname || '(kosong)'}</code>
            </div>
            <div>
              <span className="font-medium text-[#1E293B]">Path saat ini:</span>{' '}
              <code className="font-mono">{result.pathname || '/'}</code>
            </div>
          </div>

          <a
            href={officialUrl}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1565C0] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0D47A1] focus:outline-none focus:ring-2 focus:ring-[#1565C0]/40"
          >
            <span>Buka Alamat Resmi</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </section>
    </main>
  );
}
