'use client';
// Lecture qui exige une connexion récente (`401 REAUTH_REQUIRED`, ADR-430) : même invite et même reprise que les
// écritures. `useWrite` sert seulement à attendre le retour de la fenêtre ; la clé d'idempotence est inutilisée.
import { ReauthPrompt } from '@/components/reauth-prompt';
import { ApiFailure } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';

export function needsRecentAuth(error: unknown): boolean {
  return error instanceof ApiFailure && error.status === 401 && error.code === 'REAUTH_REQUIRED';
}

export function ReauthRead({ onDone }: { onDone: () => void }) {
  const { reauthenticate } = useWrite(async () => onDone());
  return <ReauthPrompt onReauthenticate={reauthenticate} />;
}
