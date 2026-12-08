'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { LOCALE_PREFIX } from '@/lib/i18n/locales';
import { LOCALES, useCommonT, useLocale, type Locale } from '@/lib/i18n';

/** Même chemin et même requête, autre langue. */
export function LanguageSwitcher() {
  const t = useCommonT();
  const locale = useLocale();
  const pathname = usePathname() ?? `/${locale}`;
  const search = useSearchParams()?.toString() ?? '';
  const hrefFor = (target: Locale) =>
    pathname.replace(LOCALE_PREFIX, `/${target}`) + (search ? `?${search}` : '');
  return (
    <div
      className="flex items-center gap-2 text-[13px] font-semibold text-ink2"
      role="group"
      aria-label={t('language.label')}
    >
      {LOCALES.map((l) =>
        l === locale ? (
          <span key={l} aria-current="true" className="text-ink">
            {t(`language.${l}`)}
          </span>
        ) : (
          <a
            key={l}
            href={hrefFor(l)}
            hrefLang={l}
            className="hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {t(`language.${l}`)}
          </a>
        ),
      )}
    </div>
  );
}
