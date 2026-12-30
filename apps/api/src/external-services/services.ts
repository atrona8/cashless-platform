// Services externes que la mission 12b-1 branche au réel (interfaces.md §7). Les noms sont ceux de la liste
// `PRODUCTION_ENABLED_SERVICES` et des comptes rendus d'essai `docs/essais/<service>.json`.
export const EXTERNAL_SERVICES = [
  'psp.wave',
  'psp.paydunya',
  'psp.stripe',
  'psp.secrets',
  'kms',
  'seal-copy',
  // Mission RS (ADR-417) : compartiment S3 privé des photos ; essai à la mission HE.
  'photo-store',
  // Mission 12b-2 : autorité des terminaux et signataire des jetons d'appareil.
  'device-ca',
  'device-token-signer',
  // Mission 14f (WP05) : envoi d'e-mails du prestataire (essai SMTP).
  'mail.smtp',
  // Mission 14m (WP07) : envoi des SMS du prestataire (aucun adaptateur réel dans le dépôt : hors liste de production).
  'sms.operator',
  // Mission W : WhatsApp (API Cloud de Meta) : codes du festivalier et notifications ; compte unique de la plateforme.
  'whatsapp',
  // Mission RE (ADR-476) : alertes sur le téléphone (Firebase Cloud Messaging, HTTP v1).
  'push.fcm',
  // Création des comptes du personnel (ADR-346) : API d'administration de Keycloak, compte de service.
  'identity.keycloak-admin',
  // Mission E (WP06) : royaume `cashless-terminal` (PIN du personnel), compte de service distinct ; hors liste de production.
  'identity.keycloak-terminal',
] as const;
export type ExternalService = (typeof EXTERNAL_SERVICES)[number];

/** Services hors périmètre de la mission : jamais listables en production (D1 pour Orange Money). */
export const OUT_OF_SCOPE = [
  'psp.orange-money',
  'otp.whatsapp',
  'otp.sms',
  'otp.sms-fallback',
  'oidc',
  'edge.hardware-keystore',
  'bank',
] as const;
