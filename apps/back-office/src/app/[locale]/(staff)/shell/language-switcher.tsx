'use client';
import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { LOCALE_PREFIX } from '@/lib/i18n/locales';
import { LOCALES, useCommonT, useLocale, type Locale } from '@/lib/i18n';

/** Drapeau affiché devant chaque langue (décoratif, masqué aux lecteurs d'écran). */
const FLAGS: Record<Locale, string> = { fr: '🇫🇷', en: '🇬🇧', es: '🇪🇸', it: '🇮🇹', pt: '🇵🇹' };

/**
 * Liste déroulante des langues, comme la page de connexion : même chemin et même requête, autre langue.
 * `details`/`summary` sans script de navigation ; la liste se referme à un clic hors d'elle ou à Échap.
 */
export function LanguageSwitcher() {
  const t = useCommonT();
  const locale = useLocale();
  const pathname = usePathname() ?? `/${locale}`;
  const search = useSearchParams()?.toString() ?? '';
  const ref = useRef<HTMLDetailsElement>(null);
  const hrefFor = (target: Locale) =>
    pathname.replace(LOCALE_PREFIX, `/${target}`) + (search ? `?${search}` : '');

  useEffect(() => {
    const close = (event: MouseEvent | KeyboardEvent) => {
      const el = ref.current;
      if (!el?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== 'Escape') return;
        el.open = false;
        el.querySelector('summary')?.focus();
        return;
      }
      if (!el.contains(event.target as Node)) el.open = false;
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);

  return (
    <details ref={ref} className="relative text-[13px] font-semibold text-ink2">
      <summary
        aria-label={`${t('language.label')} : ${t(`language.${locale}`)}`}
        className="flex cursor-pointer list-none items-center gap-1.5 rounded-md border border-line px-2.5 py-1 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink [&::-webkit-details-marker]:hidden"
      >
        <span aria-hidden="true">{FLAGS[locale]}</span>
        <span>{t(`language.${locale}`)}</span>
        <span aria-hidden="true" className="text-[10px]">
          ▾
        </span>
      </summary>
      <ul
        role="list"
        aria-label={t('language.label')}
        className="absolute right-0 z-50 mt-1 min-w-40 rounded-md border border-line bg-surface py-1 shadow-lg"
      >
        {LOCALES.map((l) => (
          <li key={l}>
            <a
              href={hrefFor(l)}
              hrefLang={l}
              lang={l}
              aria-current={l === locale ? 'true' : undefined}
              className={`flex items-center gap-2 px-3 py-1.5 hover:bg-surface2 hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink ${
                l === locale ? 'text-ink' : ''
              }`}
            >
              <span aria-hidden="true">{FLAGS[l]}</span>
              {t(`language.${l}`)}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
