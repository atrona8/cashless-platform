'use client';
import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiFailure } from '@/lib/api/bff-client';

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      // Une écriture n'est jamais mise en attente puis rejouée au retour du réseau (UX-011).
      mutations: { networkMode: 'always' },
      queries: {
        retry: (count, error) =>
          count < 1 && !(error instanceof ApiFailure && error.status >= 400 && error.status < 500),
        refetchOnWindowFocus: false,
      },
    },
  });
}

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(makeQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
