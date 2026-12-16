import { notFound } from 'next/navigation';
import { BrandLogo } from '@/components/brand-logo';
import { SERVER_STRINGS } from '@/i18n/server-strings';
import { isLocale } from '@/lib/i18n/locales';

/**
 * « Session expirée » (UX-070, guide des maquettes §5.7). Hors du groupe `(staff)` : aucun appel au relais.
 * `returnTo` est seulement transmis à `/login`, qui le contrôle (`safeReturnTo`).
 */
export default async function SessionExpiredPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { returnTo } = await searchParams;
  const target = typeof returnTo === 'string' ? returnTo : `/${locale}`;
  const s = SERVER_STRINGS[locale];
  return (
    <main className="grid min-h-screen place-items-center bg-canvas p-4">
      <div className="w-full max-w-md rounded-r border border-line2 bg-surface p-5">
        <BrandLogo plate className="h-9 w-auto" />
        <h1 className="mt-4 text-lg font-semibold">{s.expiredTitle}</h1>
        <p className="mb-4 mt-1 text-sm text-ink2">{s.expiredText}</p>
        <a
          className="inline-flex h-9 items-center rounded-r border border-ink bg-ink px-4 text-sm font-medium text-surface"
          href={`/${locale}/login?returnTo=${encodeURIComponent(target)}`}
        >
          {s.signInAgain}
        </a>
      </div>
    </main>
  );
}
