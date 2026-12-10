// Cas de la matrice x-roles : psp-webhooks (mission routes-backoffice, WP10 ; interfaces.md §3, research D3).
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  {
    operationId: 'receivePspWebhook',
    external:
      'GATEWAY seulement : aucun rôle du personnel déclaré ; le personnel est seulement refusé (sonde).',
  },
  // Mission W : webhook de Meta ; l'authentification est le jeton de vérification (GET) ou la signature du corps brut (POST).
  {
    operationId: 'verifyWhatsAppWebhook',
    external:
      'GATEWAY seulement : aucun rôle du personnel déclaré ; jeton de vérification de Meta, comparé à temps constant.',
  },
  {
    operationId: 'receiveWhatsAppWebhook',
    external:
      'GATEWAY seulement : aucun rôle du personnel déclaré ; signature HMAC-SHA256 du corps brut (X-Hub-Signature-256).',
  },
];
