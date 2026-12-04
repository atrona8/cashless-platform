import type { Metadata } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Cashless — back-office',
  robots: { index: false },
};

// La mise en page lit le nonce de la requête (posé par le middleware) : cela rend les pages dynamiques, et Next
// applique alors ce nonce à ses propres scripts d'amorçage d'après l'en-tête CSP de la requête. Aucun script ni
// style en ligne n'est ajouté ici ; tout futur <Script>/<style> en ligne doit recevoir `nonce`.
export default async function RootLayout({ children }: { children: ReactNode }) {
  (await headers()).get('x-nonce');
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
