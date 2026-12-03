import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { LocaleProvider } from '@/lib/i18n';
import { isLocale } from '@/lib/i18n/locales';
import { QueryProvider } from '@/lib/api/query-provider';

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  // `<html lang>` vient du gabarit racine (WP01, inchangé) : `LocaleProvider` le met à jour côté client.
  return (
    <LocaleProvider locale={locale}>
      <QueryProvider>{children}</QueryProvider>
    </LocaleProvider>
  );
}
