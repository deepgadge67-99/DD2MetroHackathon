import { useLanguage } from '../../context/LanguageContext.jsx';

export function AccessibilityLogo({ size = 'md', showTagline = false }) {
  const dim = size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const { t } = useLanguage();

  return (
    <div className="inline-flex items-center gap-2.5">
      <div className={`${dim} rounded-xl bg-brand-700 text-white flex items-center justify-center shadow-sm shrink-0`}>
        <svg viewBox="0 0 36 36" fill="none" className="h-7 w-7" aria-hidden="true">
          <circle cx="13" cy="10" r="3" fill="currentColor" />
          <path d="M13 14.5v8m0 0l-3 7m3-7l3 4.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="12" r="2.6" fill="#99f6e4" />
          <path d="M24 16v6m0 0l-2.5 5.5M24 22l2.5 5.5M13 18h6.5" stroke="#99f6e4" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6 31c6 2 18 2 24 0" stroke="#5eead4" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
      <div className="leading-tight">
        <span className="block font-extrabold text-brand-950 text-lg tracking-tight">{t('brand')}</span>
        {showTagline && <span className="block text-xs font-medium text-brand-700">{t('tagline')}</span>}
      </div>
    </div>
  );
}

export function LanguageSwitcher({ className = '' }) {
  const { language, setLanguage } = useLanguage();
  return (
    <div className={`inline-flex items-center gap-1 rounded-xl bg-brand-50 border border-brand-200 p-1 ${className}`} role="group" aria-label="Language selector">
      {[
        { code: 'en', label: 'EN', full: 'English' },
        { code: 'hi', label: 'हिं', full: 'हिन्दी' },
        { code: 'mr', label: 'मरा', full: 'मराठी' },
      ].map((opt) => (
        <button
          key={opt.code}
          type="button"
          onClick={() => setLanguage(opt.code)}
          aria-pressed={language === opt.code}
          aria-label={`Switch language to ${opt.full}`}
          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors min-h-[32px] ${
            language === opt.code ? 'bg-brand-700 text-white shadow-sm' : 'text-brand-900 hover:bg-brand-100'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
