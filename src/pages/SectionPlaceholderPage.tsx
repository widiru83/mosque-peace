import { Clock } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';

interface SectionPlaceholderPageProps {
  eyebrow: string;
  title: string;
  description: string;
  nextPhaseNote: string;
}

export function SectionPlaceholderPage({
  eyebrow,
  title,
  description,
  nextPhaseNote,
}: SectionPlaceholderPageProps) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow={eyebrow} title={title} description={description} />

      <section className="rounded-2xl bg-[#F2EFE9] border border-[#E3DDD0] p-6 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white border border-[#B68D40]/40 text-[#7E5E22]">
          <Clock className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="mt-3 text-base font-semibold text-[#1C2421]">
          Halaman Placeholder Tahap 1
        </h3>
        <p className="mt-1.5 mx-auto max-w-md text-sm text-[#53605B] leading-relaxed">
          {nextPhaseNote}
        </p>
      </section>
    </div>
  );
}
