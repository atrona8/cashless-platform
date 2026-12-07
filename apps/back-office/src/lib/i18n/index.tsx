'use client';
import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react';
import commonFr from '@/i18n/common.fr.json';
import commonEn from '@/i18n/common.en.json';
import errorsFr from '@/i18n/errors.fr.json';
import errorsEn from '@/i18n/errors.en.json';
import commonEs from '@/i18n/common.es.json';
import commonIt from '@/i18n/common.it.json';
import commonPt from '@/i18n/common.pt.json';
import errorsEs from '@/i18n/errors.es.json';
import errorsIt from '@/i18n/errors.it.json';
import errorsPt from '@/i18n/errors.pt.json';

import type { Locale } from './locales';
export { LOCALES, type Locale } from './locales';
type Dict = Record<string, string>;
/** `fr` et `en` sont complets ; `es`, `it` et `pt` peuvent être partiels : une clé absente retombe sur le français. */
export type Messages = { fr: Dict; en: Dict; es?: Dict; it?: Dict; pt?: Dict };
export type TFunction = (key: string, vars?: Record<string, string | number>) => string;

const LocaleContext = createContext<Locale | null>(null);

/** Reçoit la langue du segment `[locale]` et la pose sur `<html lang>` (sans toucher au gabarit racine). */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  const locale = useContext(LocaleContext);
  if (!locale) throw new Error('useLocale hors de LocaleProvider');
  return locale;
}

export function translate(
  messages: Messages,
  locale: Locale,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const template = messages[locale]?.[key] ?? (locale === 'fr' ? undefined : messages.fr[key]);
  if (template === undefined) {
    if (process.env.NODE_ENV === 'development') console.warn(`[i18n] clé absente : ${key}`);
    return key;
  }
  return vars
    ? template.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
    : template;
}

export function useT(messages: Messages): TFunction {
  const locale = useLocale();
  return useCallback((key, vars) => translate(messages, locale, key, vars), [messages, locale]);
}

const COMMON: Messages = {
  fr: { ...commonFr, ...errorsFr },
  en: { ...commonEn, ...errorsEn },
  es: { ...commonEs, ...errorsEs },
  it: { ...commonIt, ...errorsIt },
  pt: { ...commonPt, ...errorsPt },
};

/** Textes communs (`src/i18n/common.*.json`) et messages d'erreur (`errors.*.json`). */
export function useCommonT(): TFunction {
  return useT(COMMON);
}
