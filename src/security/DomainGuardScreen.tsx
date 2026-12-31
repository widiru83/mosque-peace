import { ShieldAlert, ExternalLink } from 'lucide-react';
import { ALLOWED_HOSTNAME, ALLOWED_PATH_PREFIX, type DomainAccessResult } from './domainGuard';

interface DomainGuardScreenProps {
  result: DomainAccessResult;
}

export function DomainGuardScreen({ result }: DomainGuardScreenProps) {
  const officialUrl = `https://${ALLOWED_HOSTNAME}${ALLOWED_PATH_PREFIX}/`;

  return (
    <main className="min-h-screen bg-[#FAF8F3] text-[#1C2421] flex items-center justify-center p-4">
      <section className="relative w-full max-w-md rounded-2xl border border-[#B68D40]/40 bg-white p-6 sm:p-8 shadow-sm overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#0F5C4C] via-[#B68D40] to-[#0F5C4C]"
        />

        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0F5C4C]/10 border border-[#B68D40]/35 text-[#0F5C4C]">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </div>

          <p className="text-xs font-semibold uppercase tracking-wider text-[#7E5E22]">
            Perlindungan Domain Mosque Peace
          </p>
          <h1 className="mt-1.5 text-xl font-bold text-[#1C2421]">
            Akses Domain Tidak Diizinkan
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#53605B]">
            Aplikasi ini hanya dapat dijalankan pada alamat resmi{' '}
            <span className="font-semibold text-[#1C2421]">
              {ALLOWED_HOSTNAME}
              {ALLOWED_PATH_PREFIX}
            </span>{' '}
            untuk menjaga keamanan data dan integritas aplikasi masjid.
          </p>

          <div className="mt-5 w-full rounded-xl bg-[#F2EFE9] border border-[#E3DDD0] px-4 py-3 text-left text-xs text-[#53605B] space-y-1">
            <div>
              <span className="font-medium text-[#1C2421]">Host saat ini:</span>{' '}
              <code className="font-mono">{result.hostname || '(kosong)'}</code>
            </div>
            <div>
              <span className="font-medium text-[#1C2421]">Path saat ini:</span>{' '}
              <code className="font-mono">{result.pathname || '/'}</code>
            </div>
          </div>

          <a
            href={officialUrl}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C4C] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0B493C] focus:outline-none focus:ring-2 focus:ring-[#0F5C4C]/40"
          >
            <span>Buka Alamat Resmi</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </section>
    </main>
  );
}
