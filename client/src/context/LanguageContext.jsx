import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { getTranslation } from '../i18n/translations.js';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    try {
      return (typeof window !== 'undefined' && window.localStorage?.getItem?.('ddd_lang')) || 'en';
    } catch {
      return 'en';
    }
  });

  const setLanguage = useCallback((lang) => {
    const valid = ['en', 'hi', 'mr'].includes(lang) ? lang : 'en';
    setLanguageState(valid);
    try {
      window.localStorage?.setItem?.('ddd_lang', valid);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const t = useCallback((path, fallback) => getTranslation(language, path, fallback), [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
