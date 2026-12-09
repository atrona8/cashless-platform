import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { cookies, headers } from 'next/headers';
import type { ReactNode } from 'react';
import { THEME_COOKIE, parseThemePreference, themeAttribute } from '@/lib/theme';
import './globals.css';

const publicSans = localFont({
  src: [
    { path: './fonts/public-sans-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/public-sans-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: './fonts/public-sans-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: './fonts/public-sans-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-public-sans',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

const outfit = localFont({
  src: [
    { path: './fonts/outfit-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: './fonts/outfit-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: './fonts/outfit-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-outfit',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

export const metadata: Metadata = {
  title: 'Cashless — back-office',
  robots: { index: false },
};

// La mise en page lit le nonce de la requête (posé par le middleware) : cela rend les pages dynamiques, et Next
// applique alors ce nonce à ses propres scripts d'amorçage d'après l'en-tête CSP de la requête. Aucun script ni
// style en ligne n'est ajouté ici ; tout futur <Script>/<style> en ligne doit recevoir `nonce`.
export default async function RootLayout({ children }: { children: ReactNode }) {
  (await headers()).get('x-nonce');
  // Thème : `data-theme` seulement pour un choix explicite ; en « système », le CSS suit
  // prefers-color-scheme.
  const theme = themeAttribute(parseThemePreference((await cookies()).get(THEME_COOKIE)?.value));
  return (
    <html lang="fr" data-theme={theme} className={`${publicSans.variable} ${outfit.variable}`}>
      <body>{children}</body>
    </html>
  );
}
