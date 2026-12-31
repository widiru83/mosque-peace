interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
}

/**
 * Sencha Ext JS Modern Panel-style Header with structured toolbar strip.
 */
export function PageHeader({ eyebrow, title, description }: PageHeaderProps) {
  return (
    <section className="rounded-xl bg-white border border-[#D5DCE4] shadow-2xs overflow-hidden">
      <div className="bg-[#F6F8FB] border-b border-[#D5DCE4] px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1565C0]">
          {eyebrow}
        </span>
        <span className="text-[10px] font-medium text-[#5B6B7C]">Mosque Peace Workspace</span>
      </div>
      <div className="px-4 sm:px-5 py-4">
        <h2 className="text-lg sm:text-xl font-bold text-[#1E293B]">{title}</h2>
        <p className="mt-1 text-xs sm:text-sm text-[#5B6B7C] leading-relaxed">{description}</p>
      </div>
    </section>
  );
}
