import { useState } from 'react';
import { BookOpen, Globe, ShieldAlert } from 'lucide-react';
import { loadUiPreferences, saveUiPreferences } from '../db/uiPreferences';
import { USER_GUIDE_CONTENT } from '../data/userGuideContent';
import { PageHeader } from '../components/layout/PageHeader';

export function GuidePage() {
  const [lang, setLang] = useState<'id' | 'en'>(() => loadUiPreferences().language);
  const copy = USER_GUIDE_CONTENT[lang];

  function handleLanguageChange(nextLang: 'id' | 'en') {
    setLang(nextLang);
    saveUiPreferences({ language: nextLang });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#7E5E22]">
          <Globe className="h-4 w-4" aria-hidden="true" />
          <span>Bahasa Panduan / Guide Language:</span>
        </div>
        <div className="inline-flex rounded-xl bg-[#F2EFE9] border border-[#E3DDD0] p-1">
          <button
            type="button"
            onClick={() => handleLanguageChange('id')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              lang === 'id' ? 'bg-[#0F5C4C] text-white' : 'text-[#1C2421]'
            }`}
          >
            Bahasa Indonesia
          </button>
          <button
            type="button"
            onClick={() => handleLanguageChange('en')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              lang === 'en' ? 'bg-[#0F5C4C] text-white' : 'text-[#1C2421]'
            }`}
          >
            English
          </button>
        </div>
      </div>

      <PageHeader eyebrow={copy.eyebrow} title={copy.title} description={copy.description} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {copy.sections.map((section) => (
          <article
            key={section.title}
            className="rounded-2xl bg-white border border-[#E3DDD0] p-5 shadow-2xs space-y-3"
          >
            <h3 className="text-sm font-bold text-[#0F5C4C] flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#B68D40] shrink-0" aria-hidden="true" />
              <span>{section.title}</span>
            </h3>
            <ul className="space-y-2 text-xs leading-relaxed text-[#53605B] list-disc pl-4">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <section className="rounded-2xl bg-[#F2EFE9] border border-[#B68D40]/45 p-5 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-[#7E5E22] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-bold text-[#1C2421]">{copy.transparencyTitle}</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#53605B]">{copy.transparencyBody}</p>
        </div>
      </section>
    </div>
  );
}
