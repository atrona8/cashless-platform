// Marque « une transaction est ouverte dans ce fil asynchrone », posée par `TenantTx` et
// `PlatformTx` : permet de refuser à l'exécution un appel réseau fait pendant une transaction
// (ADR-417, envoi d'une photo de reçu).
import { AsyncLocalStorage } from 'node:async_hooks';

const scope = new AsyncLocalStorage<{ open: boolean }>();

export const inTransaction = (): boolean => scope.getStore()?.open === true;

/** Exécute le corps d'une transaction ; un travail laissé en fond n'est plus marqué après elle. */
export async function markTransaction<T>(body: () => Promise<T>): Promise<T> {
  const flag = { open: true };
  try {
    return await scope.run(flag, body);
  } finally {
    flag.open = false;
  }
}
