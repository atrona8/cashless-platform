import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { hasSession } from '@/server/auth/require-session';
import { StaffProvider } from '@/lib/staff/staff-context';
import { isLocale } from '@/lib/i18n/locales';
import { Shell } from './shell/shell';

/** Chemin relatif du site seulement ; `/login` fait son propre contrôle (`safeReturnTo`). */
function pathFromHeader(value: string | null, locale: string): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : `/${locale}`;
}

export default async function StaffLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (!(await hasSession())) {
    const path = pathFromHeader((await headers()).get('x-pathname'), locale);
    redirect(`/${locale}/login?returnTo=${encodeURIComponent(path)}`);
  }
  return (
    <StaffProvider>
      <Shell>{children}</Shell>
    </StaffProvider>
  );
}
