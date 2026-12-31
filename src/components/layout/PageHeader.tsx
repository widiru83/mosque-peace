import { IslamicGeometricAccent } from '../../theme/IslamicPattern';

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
}

export function PageHeader({ eyebrow, title, description }: PageHeaderProps) {
  return (
    <section className="relative rounded-2xl bg-white border border-[#E3DDD0] p-5 sm:p-6 shadow-2xs overflow-hidden">
      <IslamicGeometricAccent className="absolute right-0 top-0 w-56 h-28 opacity-65" />
      <div className="relative max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#7E5E22]">{eyebrow}</p>
        <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#1C2421]">{title}</h2>
        <p className="mt-1.5 text-sm text-[#53605B] leading-relaxed">{description}</p>
      </div>
    </section>
  );
}
