import { headers } from 'next/headers';
import { BrandLogo } from '@/components/brand-logo';
import { SERVER_STRINGS, serverLocale } from '@/i18n/server-strings';

/** Page inconnue, dans la langue de l'adresse ou du navigateur (UX-069). */
export default async function NotFound() {
  const h = await headers();
  const locale = serverLocale(h.get('x-pathname'), h.get('accept-language'));
  const s = SERVER_STRINGS[locale];
  return (
    <main className="grid min-h-screen place-items-center bg-canvas p-4">
      <div className="w-full max-w-md rounded-r border border-line2 bg-surface p-5">
        <BrandLogo plate className="h-9 w-auto" />
        <h1 className="mt-4 text-lg font-semibold">{s.notFoundTitle}</h1>
        <p className="mb-4 mt-1 text-sm text-ink2">{s.notFoundText}</p>
        <a className="text-sm font-medium underline" href={`/${locale}`}>
          {s.backHome}
        </a>
      </div>
    </main>
  );
}
