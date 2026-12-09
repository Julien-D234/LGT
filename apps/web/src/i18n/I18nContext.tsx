import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Language } from '@ticketing/shared';
import fr from './fr.json';
import en from './en.json';

const dicts: Record<Language, Record<string, unknown>> = { fr, en };

export function translate(lang: Language, key: string): string {
  const parts = key.split('.');
  let cur: unknown = dicts[lang];
  for (const p of parts) {
    if (cur && typeof cur === 'object' && p in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[p];
    } else {
      cur = null;
      break;
    }
  }
  if (typeof cur === 'string') return cur;
  let fallback: unknown = dicts.en;
  for (const p of parts) {
    if (fallback && typeof fallback === 'object' && p in (fallback as Record<string, unknown>)) {
      fallback = (fallback as Record<string, unknown>)[p];
    } else {
      return key;
    }
  }
  return typeof fallback === 'string' ? fallback : key;
}

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function initialLang(): Language {
  const stored = localStorage.getItem('lgt-lang');
  return stored === 'en' ? 'en' : 'fr';
}

export function LanguageProvider({
  children,
  initial,
}: {
  children: ReactNode;
  initial?: Language;
}): JSX.Element {
  const [lang, setLangState] = useState<Language>(initial ?? initialLang());

  const setLang = (next: Language): void => {
    setLangState(next);
    localStorage.setItem('lgt-lang', next);
  };

  const value = useMemo<I18nContextValue>(
    () => ({ lang, setLang, t: (key: string) => translate(lang, key) }),
    [lang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within LanguageProvider');
  return ctx;
}
