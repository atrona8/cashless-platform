// Cas d'isolement de `getPlatformIdentitySettings` (14h, WP09) : lecture réservée à la plateforme
// (`PLATFORM_ADMIN`, sans périmètre de prestataire). Tout le personnel de B, y compris l'administrateur de son
// prestataire, reçoit un refus ; aucune donnée de A n'est lue (le réglage est celui de la plateforme).
import type { BackofficeIsolationCase } from './registry';

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'getPlatformIdentitySettings',
    method: 'GET',
    path: () => '/platform/identity-settings',
  },
];
