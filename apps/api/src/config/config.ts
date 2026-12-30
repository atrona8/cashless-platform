// Configuration lue dans l'environnement (pas de @nestjs/config : aucune dépendance ajoutée).
import { createPrivateKey } from 'node:crypto';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { nodeEnv } from '@cashless/shared-rules';
import { Secret } from '../psp/secret';

export interface HttpTimeouts {
  /**
   * Connexion gardée ouverte sans requête (`HTTP_KEEP_ALIVE_TIMEOUT_MS`, 65 s). DOIT dépasser le délai d'inactivité du
   * répartiteur de charge (60 s par défaut sur un ALB) : sinon il réutilise une connexion que l'API ferme, et rend 502.
   */
  keepAliveMs: number;
  /** Réception des en-têtes (`HTTP_HEADERS_TIMEOUT_MS`, 20 s). */
  headersMs: number;
  /** Réception de la requête entière (`HTTP_REQUEST_TIMEOUT_MS`, 120 s : photo de 3 Mio sur un réseau lent). */
  requestMs: number;
}

export interface AppConfig {
  port: number;
  databaseUrl: string;
  poolSize: number;
  /**
   * Taille du pool DÉDIÉ aux verrous de lot hors ligne (`OFFLINE_BATCH_POOL_SIZE`, 20 ; R-30.7, mission 7) : une
   * connexion tenue par lot en cours de traitement, séparée du pool principal.
   */
  offlineBatchPoolSize: number;
  /** Rôle `cashless_platform` (contrat platform-access) : écritures de niveau plateforme seulement. */
  platformDatabaseUrl: string;
  platformPoolSize: number;
  /**
   * Attente maximale d'une connexion, pool plein compris (`DB_CONNECT_TIMEOUT_MS`, 3 s ; charte NODE-2) : un terminal
   * sans réponse passe hors ligne après 3 s (SPEC §9.8), attendre plus longtemps ne sert personne.
   */
  dbConnectTimeoutMs: number;
  /** Délais du serveur HTTP (charte NODE-3). */
  http: HttpTimeouts;
  problemTypeBase: string;
  production: boolean;
  oidc: OidcConfig;
  /** Rôles de base des processus des clés de bracelet (mission bracelets-nfc) : un pool par processus. */
  tagKeysDatabaseUrl: string;
  personalizationDatabaseUrl: string;
  tagCheckDatabaseUrl: string;
  keyAdminDatabaseUrl: string;
  /**
   * Processus `edge` (mission passerelle-locale, WP10) : rôle `cashless_edge` (`DATABASE_URL_EDGE`), écouteur TLS
   * propre (`EDGE_TLS_CERT_FILE`, `EDGE_TLS_KEY_FILE`), seule autorité cliente celle des passerelles
   * (`EDGE_CA_CERT_FILE`) et port (`EDGE_LISTEN_PORT`). Facultatifs ici (les autres processus n'en ont pas l'usage) :
   * le processus `edge` les exige en production et refuse un port absent (processes/bootstrap.ts, main.edge.ts).
   */
  edgeDatabaseUrl: string;
  edgeTlsCertFile: string | null;
  edgeTlsKeyFile: string | null;
  edgeCaCertFile: string | null;
  edgeListenPort: number | null;
  /** Processus `maintenance` (mission hors-ligne-snapshots-lots, WP10) : rôle `cashless_maint`, purges seules. */
  maintenanceDatabaseUrl: string;
  /** Rôle `cashless_snapcontent` du processus snapshot-content (mission hors-ligne-snapshots-lots, WP11). */
  snapshotContentDatabaseUrl: string;
  /** Pas entre deux passages du processus snapshot-content, en secondes (`SNAPSHOT_POLL_SECONDS`, 1). */
  snapshotPollSeconds: number;
  /** Âge au-delà duquel le prochain snapshot est un FULL (`SNAPSHOT_FULL_EVERY_SECONDS`, 3 600). */
  snapshotFullEverySeconds: number;
  /** Attente d'une signature avant de jeter un brouillon (`SNAPSHOT_ORPHAN_DISCARD_SECONDS`, 600 ; > 300, alarme du signataire). */
  snapshotOrphanDiscardSeconds: number;
  /** Rôle `cashless_snapsign` du processus snapshot-signer (WP13) ; vide accepté hors de ce processus. */
  snapshotSignerDatabaseUrl: string;
  /** Référence KMS de la clé de signature des snapshots (WP13) ; vide en production refusé par le signataire. */
  snapshotSigningKeyRef: string;
  /** Secret de l'empreinte des codes de rattachement (32 octets au moins), hors de la base. */
  claimCodeHmacKey: Buffer;
  /** Version du secret des empreintes de codes de rattachement (`CLAIM_CODE_HMAC_KEY_VERSION`, entier de 1 à 32767, 1 par défaut). */
  claimCodeKeyVersion: number;
  /** Attente de la réponse de WhatsApp avant le repli (`OTP_WHATSAPP_TIMEOUT_MS`, 1 000 à 15 000, 10 000 par défaut). */
  otpWhatsappTimeoutMs: number;
  /** Attente du SMS principal avant le repli (`OTP_SMS_PRIMARY_TIMEOUT_MS`, 1 000 à 20 000, 20 000 par défaut) : le code reste en mémoire 35 s au plus. */
  otpSmsPrimaryTimeoutMs: number;
  /** Durée de vie en mémoire d'une clé de données en clair, en secondes (0 à 300 ; 0 = aucun cache). */
  tagDekCacheSeconds: number;
  /** Clé d'emballage des clés de données dans le service de clés ; obligatoire en production. */
  tagWrappingKeyRef: string;
  /** Domaine des liens imprimés sur les bracelets (`https://<domaine>/c/<code>`, ADR-56) ; obligatoire en production. */
  claimCodeDomain: string;
  /**
   * Nombre de répartiteurs (proxys) de confiance devant les processus HTTP (`TRUST_PROXY_HOPS`, OP-N53) : Express
   * prend pour adresse du client celle qui se trouve à ce nombre de sauts dans `X-Forwarded-For`, jamais plus loin.
   * 0 : aucun proxy, l'adresse est celle de la connexion. Obligatoire en production, aucun défaut.
   */
  trustProxyHops: number;
  /** Recherches par numéro par personne et par minute (`STAFF_PHONE_SEARCH_PER_MINUTE`, 1 à 1000, 20). */
  staffPhoneSearchPerMinute: number;

  // ----- Mission identite-enrolement-terminaux (research R-03, R-07, R-09, R-13) -----
  /**
   * Certificat et clé du serveur HTTPS des processus (`TLS_CERT_FILE`, `TLS_KEY_FILE`, R-03). Obligatoires en
   * production ; hors production, absents tous deux = écoute en clair (tests d'intégration existants).
   */
  tlsCertFile: string | null;
  tlsKeyFile: string | null;
  /**
   * Autorité des terminaux (`DEVICE_CA_CERT_FILE`, PEM) : seule autorité cliente du mTLS (`ca`). Obligatoire en
   * production, et partout dès que TLS est configuré (sans elle, Node jugerait les certificats clients contre les
   * autorités publiques).
   */
  deviceCaCertFile: string | null;
  /**
   * Clé de l'autorité DE TEST des terminaux (`DEVICE_CA_FAKE_KEY_FILE`), lue seulement par le faux de l'autorité.
   * Présente en production : refus de démarrer.
   */
  deviceCaFakeKeyFile: string | null;
  /**
   * Empreinte SHA-256 (64 hex minuscules) du certificat de l'autorité ACTIVE dans le faisceau
   * `DEVICE_CA_CERT_FILE` (`DEVICE_CA_ACTIVE_CERT_SHA256`) ; exigée en mode `real`, sinon `null`.
   */
  deviceCaActiveCertSha256: string | null;
  /** Référence KMS (ARN ou alias) de la clé de l'autorité active (`DEVICE_CA_KEY_REF`) ; exigée par la fabrique de WP02. */
  deviceCaKeyRef: string | null;
  /** JWKS des clés publiques de jetons d'appareil (`DEVICE_TOKEN_PUBLIC_KEYS_FILE`) ; exigé en mode `real`. Jamais lu par `loadConfig`. */
  deviceTokenPublicKeysFile: string | null;
  /** `kid` de la clé de jetons ACTIVE (`DEVICE_TOKEN_ACTIVE_KID`) ; exigé en mode `real`. */
  deviceTokenActiveKid: string | null;
  /** Référence KMS (ARN ou alias) de la clé de jetons active (`DEVICE_TOKEN_KEY_REF`) ; exigée par la fabrique de WP02. */
  deviceTokenKeyRef: string | null;
  /** Délai d'un appel KMS des clés des terminaux (`DEVICE_KEYS_KMS_TIMEOUT_MS`, 500 à 30 000, défaut 5000). */
  deviceKeysKmsTimeoutMs: number;
  /** Émetteur (`iss`) des jetons d'appareil (`DEVICE_TOKEN_ISSUER`, contracts/device-tokens.md). */
  deviceTokenIssuer: string;
  /**
   * Durée du jeton d'appareil en secondes (`DEVICE_TOKEN_TTL_SECONDS`, R-07) : 60 à 900 en
   * production (15 min au plus, spécification et contrat ; DRIFT-2 de la revue post-fusion), 60 à
   * 3600 ailleurs ; 900 en test.
   */
  deviceTokenTtlSeconds: number;
  /** Durée du jeton de rafraîchissement en jours (`DEVICE_REFRESH_TOKEN_TTL_DAYS`, 1 à 90 ; 30 en test, R-07). */
  deviceRefreshTokenTtlDays: number;
  /** Durée du certificat client en jours (`DEVICE_CERT_VALIDITY_DAYS`, 1 à 730 ; 365 en test, R-09). */
  deviceCertValidityDays: number;
  /** Racines Google de l'attestation Android (`ANDROID_ATTESTATION_ROOTS`, fichier PEM, R-05). */
  androidAttestationRoots: string | null;
  /** Paquet de l'application terminal Android (`ANDROID_APP_PACKAGE`). */
  androidAppPackage: string;
  /**
   * Empreintes SHA-256 autorisées du certificat de signature de l'application (`ANDROID_APP_SIGNING_DIGESTS`, liste
   * séparée par des virgules, hexadécimal ; les `:` de `keytool` sont admis). Rendues en hexadécimal minuscule.
   */
  androidAppSigningDigests: string[];
  /** Niveau de correctif minimal, `AAAAMM` (`ANDROID_MIN_PATCH_LEVEL`, R-05). */
  androidMinPatchLevel: number;
  /** Racine Apple App Attestation (`IOS_APP_ATTEST_ROOT`, fichier PEM, R-06). */
  iosAppAttestRoot: string | null;
  /** Identifiant d'équipe Apple (`IOS_TEAM_ID`, 10 caractères). */
  iosTeamId: string;
  /** Identifiant de l'application iOS (`IOS_BUNDLE_ID`). */
  iosBundleId: string;
  /** Environnement App Attest (`IOS_APP_ATTEST_ENVIRONMENT`) : `production` exigé en production (R-06). */
  iosAppAttestEnvironment: IosAppAttestEnvironment;
  /** Secret de l'empreinte des requêtes idempotentes (`IDEMPOTENCY_HMAC_KEY`, 32 octets au moins, R-13). */
  idempotencyHmacKey: Buffer;
  /** Secret de l'empreinte des codes d'enrôlement (`ENROLLMENT_CODE_HMAC_KEY`, 32 octets au moins, R-13). */
  enrollmentCodeHmacKey: Buffer;
  /**
   * Clé de l'appel interne API vers processus `vendor-pin` (`VENDOR_PIN_CALL_KEY`, 32 octets au
   * moins).
   */
  vendorPinCallKey: Buffer;
  /**
   * Adresse du processus `vendor-pin` (`VENDOR_PIN_URL`) : origine seule ; `''` en production si
   * absente.
   */
  vendorPinUrl: string;
  /**
   * Chaîne de connexion du rôle `cashless_pin` (`DATABASE_URL_PIN`) ; `''` en production si
   * absente.
   */
  pinDatabaseUrl: string;
  /**
   * Anneau de clés d'IBAN (`IBAN_KEYRING`, `kid:base64(32 octets)`, séparés par des virgules).
   * Jamais journalisé.
   */
  ibanKeyring: ReadonlyMap<string, Buffer>;
  /** `kid` de l'anneau qui chiffre les nouveaux IBAN (`IBAN_ACTIVE_KID`). */
  ibanActiveKid: string;
  /**
   * Anneau de clés du mot de passe SMTP du prestataire (`SMTP_KEYRING`, même forme que `IBAN_KEYRING`).
   * Écart de sécurité accepté par le porteur (14f, au lieu du KMS). Jamais journalisé.
   */
  smtpKeyring: ReadonlyMap<string, Buffer>;
  /** `kid` de l'anneau qui scelle les nouveaux mots de passe SMTP (`SMTP_ACTIVE_KID`). */
  smtpActiveKid: string;
  /** Envoi SMTP réel de l'e-mail d'essai (`MAIL_SMTP_REAL === '1'`) ; sinon aucun envoi (WP05). */
  mailSmtpReal: boolean;
  /**
   * Secret argon2 du dérivé du PIN dans l'empreinte d'idempotence (`VENDOR_PIN_IDEMPOTENCY_SECRET`, 32 octets
   * au moins, ADR-126) : distinct de `VENDOR_PIN_SECRET`, pour qu'un registre d'idempotence volé ne serve pas
   * à attaquer `vendor.pin_hash` (et inversement). Hors de la base, jamais journalisé.
   */
  vendorPinIdempotencySecret: Buffer;
  /**
   * Secret des jetons et empreintes de l'authentification des festivalier (`CUSTOMER_AUTH_HMAC_KEY`, 32 octets au
   * moins) : on n'en tire que des sous-clés (`customer-auth/customer-keys.ts`), jamais d'usage direct.
   */
  customerAuthHmacKey: Buffer;
  /** Demandes de code par adresse et par heure (`CUSTOMER_OTP_IP_HOURLY_MAX`, entier ≥ 1, défaut 10). */
  customerOtpIpHourlyMax: number;
  /**
   * Tolérance d'horloge par défaut des terminaux (`CLOCK_TOLERANCE_SECONDS`, 0 à 300 ; 120 en test, défaut du
   * contrat) : la valeur de la configuration de l'événement, lue à l'exécution, prime.
   */
  clockToleranceSeconds: number;
  /**
   * Autorités (`host[:port]`) auxquelles un terminal peut adresser une requête signée
   * (`DEVICE_REQUEST_AUTHORITIES`, liste séparée par des virgules ; research R-04, lot WP12) :
   * `@authority` est signé, et une requête signée pour une autre autorité (la passerelle locale, un
   * autre déploiement) est refusée. Obligatoire en production ; `host:*` (tout port) hors
   * production seulement.
   */
  deviceRequestAuthorities: string[];
  /**
   * Mode des quatre services externes (mission 12b-1) : `PSP_ADAPTERS`, `PSP_SECRET_STORE`, `KMS_BACKEND`,
   * `SEAL_COPY`. Hors production : `fake` par défaut. En production : absent = `real`, `fake` posé = refus de
   * démarrer ; la liste `PRODUCTION_ENABLED_SERVICES` (WP10) décide ensuite si le service réel tourne.
   */
  externalModes: ExternalModes;
  /**
   * Mode par fournisseur (`PSP_ADAPTER_MODES=STRIPE:real,WAVE:fake`, mission 14n) : l'emporte sur `PSP_ADAPTERS` pour
   * les fournisseurs listés. HORS PRODUCTION seulement : la variable posée en production refuse le démarrage.
   */
  pspProviderModes: Partial<Record<'WAVE' | 'ORANGE_MONEY' | 'PAYDUNYA' | 'STRIPE', ExternalMode>>;
  /**
   * Dossier du coffre « fichier » des secrets PSP (`PSP_SECRET_STORE=file` + `PSP_SECRET_FILE_DIR`, mission 14n) :
   * un JSON par référence, au format du coffre AWS. Hors production seulement ; `null` hors de ce mode.
   */
  pspSecretFileDir: string | null;
  /** Recharge minimale par carte en unités de la devise (`PSP_CARD_MIN_TOPUP_XOF`, entier > 0, défaut 500 ; même règle en production). */
  pspCardMinTopup: bigint;
  /** Délai d'un appel sortant vers un PSP (`PSP_HTTP_TIMEOUT_MS`, 1 000 à 30 000 ms, défaut 10 000). */
  pspHttpTimeoutMs: number;
  /** Adresses de base des API des PSP (`WAVE_API_BASE`, `PAYDUNYA_API_BASE`, `STRIPE_API_BASE`). */
  pspBases: { wave: string; paydunya: string; stripe: string };
  /** Adresses de retour par défaut de Wave (`WAVE_DEFAULT_SUCCESS_URL`, `WAVE_DEFAULT_ERROR_URL`). */
  waveDefaultUrls: { success: string | null; error: string | null };
  /** AWS : région (`AWS_REGION`) et adresse de service de test (`AWS_ENDPOINT_URL`, refusée en production). */
  aws: { region: string; endpoint: string | null };
  /** Copie externe des scellements : seau (`SEAL_COPY_BUCKET`) et rétention (`SEAL_COPY_RETENTION_DAYS`). */
  sealCopy: { bucket: string | null; retentionDays: number };
  /** WhatsApp (mission W) : compte unique de la plateforme, API Cloud de Meta. Secrets enveloppés, jamais journalisés. */
  whatsapp: WhatsAppSettings;
  fcm: FcmSettings | null;
  /** Comptes du personnel sur le serveur d'identité (ADR-346) : compte de service Keycloak. Secret enveloppé. */
  identityAdmin: IdentityAdminSettings;
  /**
   * Royaume `cashless-terminal` (mission E, WP06) : PIN du personnel de terrain. Toujours posé par `loadConfig` ; absent
   * des configurations construites à la main (traité comme `fake` hors production).
   */
  terminalIdentity?: TerminalIdentitySettings;
  /** Clé de l'empreinte des codes d'activation des vendeurs (`VENDOR_CODE_HMAC_KEY`, mission E). */
  vendorCodeHmacKey?: Buffer;
  /** Purge de `staff_session` (`STAFF_SESSION_RETENTION_HOURS`, défaut 36 : 12 h de durée plus 24 h). */
  staffSessionRetentionHours?: number;
  /** Purge de `approval_token_grant` (`APPROVAL_GRANT_RETENTION_HOURS`, défaut 24). */
  approvalGrantRetentionHours?: number;
}

/** Client confidentiel du royaume des terminaux : identifiant et secret (enveloppé, jamais affiché). */
export interface TerminalClientSettings {
  clientId: string | null;
  clientSecret: Secret | null;
}

/**
 * Royaume `cashless-terminal` (mission E, `interfaces.md` §6). `mode` : `real` ou `fake` (`TERMINAL_IDENTITY_MODE`).
 * Un réglage absent hors production reste `null` : l'adaptateur réel répond alors « indisponible ».
 */
export interface TerminalIdentitySettings {
  mode: 'real' | 'fake';
  issuer: string | null;
  jwksUri: string | null;
  sessionAudience: string;
  /** Base des points d'accès (jetons, administration), sans barre finale. */
  baseUrl: string | null;
  realm: string | null;
  session: TerminalClientSettings;
  approval: TerminalClientSettings;
  admin: TerminalClientSettings;
  /** Délai d'un appel sortant : celui de `IDENTITY_ADMIN_HTTP_TIMEOUT_MS`. */
  httpTimeoutMs: number;
}

/**
 * Création des comptes du personnel (décision du porteur du 10/12/2026, ADR-346). Royaume et adresse tirés de
 * `OIDC_ISSUER` (`<base>/realms/<royaume>`) : le compte est créé là où l'API vérifie les jetons. `IDENTITY_ADMIN_BASE`
 * remplace l'adresse seule (réseau interne) ; `IDENTITY_ADMIN_CLIENT_ID` et `IDENTITY_ADMIN_CLIENT_SECRET` : compte de
 * service limité à « gérer les utilisateurs ». Un réglage absent reste `null` : l'adaptateur réel répond alors 503.
 */
export interface IdentityAdminSettings {
  baseUrl: string | null;
  realm: string | null;
  clientId: string | null;
  clientSecret: Secret | null;
  /** Délai d'un appel sortant (`IDENTITY_ADMIN_HTTP_TIMEOUT_MS`, 1 000 à 15 000 ms, défaut 5 000). */
  httpTimeoutMs: number;
}

/**
 * Compte de service Firebase des alertes du téléphone (mission RE, ADR-476) : `FCM_PROJECT_ID`,
 * `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY` (PEM ; `\n` littéraux admis). Les trois, ou aucune
 * (`null` : envoi éteint en production).
 */
export interface FcmSettings {
  projectId: string;
  clientEmail: string;
  privateKey: Secret;
}

/**
 * Réglages WhatsApp (mission W, `docs/SERVICES-EXTERNES.md` §2.13). Aucune valeur dans le dépôt : tout vient de
 * l'environnement. Les secrets sont des `Secret` (jamais affichés). Un réglage absent reste `null` : la complétude est
 * exigée par l'adaptateur réel (à la construction pour le code du festivalier, à l'envoi pour les notifications).
 */
export interface WhatsAppSettings {
  accessToken: Secret | null;
  phoneNumberId: string | null;
  /** Identifiant du compte WhatsApp Business (essai : existence des modèles). */
  wabaId: string | null;
  /** Identifiant de l'app Meta (essai : validité du jeton par `debug_token`). */
  appId: string | null;
  /** Version de la Graph API, épinglée (`v20.0` par défaut). */
  apiVersion: string;
  /** Adresse de base : https ; `http://127.0.0.1` ou `http://localhost` hors production seulement. */
  apiBase: string;
  /** Secret de l'app : signe les webhooks (`X-Hub-Signature-256`). */
  appSecret: Secret | null;
  /** Jeton de vérification de l'abonnement au webhook (GET). */
  verifyToken: Secret | null;
  otpTemplate: { name: string | null; lang: string };
  notifyTemplate: { name: string | null; lang: string };
  /** Message au festivalier après la correction d'une recharge (mission RE). */
  correctionTemplate: { name: string | null; lang: string };
  /** Délai d'un appel sortant (`WHATSAPP_HTTP_TIMEOUT_MS`, 1 000 à 15 000 ms, défaut 5 000). */
  httpTimeoutMs: number;
}

export type ExternalMode = 'fake' | 'real';
export interface ExternalModes {
  psp: ExternalMode;
  pspSecrets: ExternalMode;
  kms: ExternalMode;
  sealCopy: ExternalMode;
  /**
   * Mission 12b-2 (`DEVICE_KEYS`) : autorité des terminaux et signataire des jetons. Toujours posé par `loadConfig` ;
   * absent dans les configurations construites à la main, donc traité comme le chemin actuel (`real` en production,
   * `fake` ailleurs).
   */
  deviceKeys?: ExternalMode;
  /**
   * Mission W (`WHATSAPP`) : `fake` hors production par défaut ; en production absent = `real` et `fake` posé = refus.
   * Absent des configurations construites à la main : traité comme `fake` hors production, `real` en production.
   */
  whatsapp?: ExternalMode;
  /**
   * Comptes du personnel (`IDENTITY_ADMIN`, ADR-346) : `fake` hors production par défaut ; en production absent = `real`
   * et `fake` posé = refus. Absent des configurations construites à la main : comme `whatsapp`.
   */
  identityAdmin?: ExternalMode;
}

export const IOS_APP_ATTEST_ENVIRONMENTS = ['production', 'development'] as const;
export type IosAppAttestEnvironment = (typeof IOS_APP_ATTEST_ENVIRONMENTS)[number];

/** Serveur d'identité (contracts/identity.md, research R-01) : les quatre valeurs sont obligatoires en production. */
export interface OidcConfig {
  issuer: string;
  audience: string;
  /** Audience des jetons d'approbation sur place (R-09), distincte de celle des jetons d'accès. */
  approvalAudience: string;
  jwksUri: string;
  clockToleranceSeconds: number;
}

/** Valeurs hors production (tests, poste local) : émetteur du faux serveur d'identité. */
const TEST_OIDC = {
  OIDC_ISSUER: 'https://idp.test',
  OIDC_AUDIENCE: 'cashless-api',
  OIDC_APPROVAL_AUDIENCE: 'cashless-approval',
  OIDC_JWKS_URI: 'https://idp.test/.well-known/jwks.json',
} as const;

function loadOidc(env: NodeJS.ProcessEnv, production: boolean): OidcConfig {
  const read = (name: keyof typeof TEST_OIDC): string => {
    const value = env[name];
    if (value) return value;
    if (production)
      throw new Error(
        `${name} manquant : configuration du serveur d'identité obligatoire en production`,
      );
    return TEST_OIDC[name];
  };
  const jwksUri = read('OIDC_JWKS_URI');
  let protocol: string;
  try {
    protocol = new URL(jwksUri).protocol;
  } catch {
    throw new Error(`OIDC_JWKS_URI : URL invalide (reçu « ${jwksUri} »)`);
  }
  // Une JWKS servie en clair permettrait de substituer les clés (R-11 A2).
  if (production && protocol !== 'https:')
    throw new Error('OIDC_JWKS_URI : https obligatoire en production');
  return {
    issuer: read('OIDC_ISSUER'),
    audience: read('OIDC_AUDIENCE'),
    approvalAudience: read('OIDC_APPROVAL_AUDIENCE'),
    jwksUri,
    clockToleranceSeconds: 10,
  };
}

const LOCAL_DATABASE_URL =
  'postgres://cashless_app:cashless_app_local@127.0.0.1:5433/cashless_test';
const LOCAL_PLATFORM_DATABASE_URL =
  'postgres://cashless_platform:cashless_platform_local@127.0.0.1:5433/cashless_test';

const LOCAL_TAG_URLS = {
  DATABASE_URL_TAGKEYS:
    'postgres://cashless_tagkeys:cashless_tagkeys_local@127.0.0.1:5433/cashless_test',
  DATABASE_URL_PERSO: 'postgres://cashless_perso:cashless_perso_local@127.0.0.1:5433/cashless_test',
  DATABASE_URL_TAGCHECK:
    'postgres://cashless_tagcheck:cashless_tagcheck_local@127.0.0.1:5433/cashless_test',
  DATABASE_URL_KEYADMIN:
    'postgres://cashless_keyadmin:cashless_keyadmin_local@127.0.0.1:5433/cashless_test',
  DATABASE_URL_MAINT: 'postgres://cashless_maint:cashless_maint_local@127.0.0.1:5433/cashless_test',
  DATABASE_URL_SNAPCONTENT:
    'postgres://cashless_snapcontent:cashless_snapcontent_local@127.0.0.1:5433/cashless_test',
  DATABASE_URL_EDGE: 'postgres://cashless_edge:cashless_edge_local@127.0.0.1:5433/cashless_test',
  DATABASE_URL_SNAPSIGN:
    'postgres://cashless_snapsign:cashless_snapsign_local@127.0.0.1:5433/cashless_test',
  DATABASE_URL_PIN: 'postgres://cashless_pin:cashless_pin_local@127.0.0.1:5433/cashless_test',
  DATABASE_URL_CLAIMADMIN:
    'postgres://cashless_claimadmin:cashless_claimadmin_local@127.0.0.1:5433/cashless_test',
} as const;

/** Secret de test, hors production seulement : sa valeur est publique. */
const TEST_CLAIM_CODE_HMAC_KEY = Buffer.from(
  'cashless-claim-code-hmac-key-de-test-uniquement-0000',
  'utf8',
);

/** Secrets de test, hors production seulement : leurs valeurs sont publiques. */
const TEST_IDEMPOTENCY_HMAC_KEY = Buffer.from(
  'cashless-idempotency-hmac-key-de-test-uniquement-00',
  'utf8',
);
const TEST_ENROLLMENT_CODE_HMAC_KEY = Buffer.from(
  'cashless-enrollment-code-hmac-key-de-test-uniquement',
  'utf8',
);
const TEST_VENDOR_PIN_SECRET = Buffer.from(
  'cashless-vendor-pin-secret-argon2-de-test-uniquement',
  'utf8',
);

const TEST_VENDOR_PIN_IDEMPOTENCY_SECRET = Buffer.from(
  'cashless-vendor-pin-idempotency-secret-de-test-uniquement',
  'utf8',
);
const TEST_CUSTOMER_AUTH_HMAC_KEY = Buffer.from(
  'cashless-customer-auth-hmac-key-de-test-uniquement-0',
  'utf8',
);
/** Clé de l'empreinte des codes des vendeurs (mission E), hors production seulement : sa valeur est publique. */
export const TEST_VENDOR_CODE_HMAC_KEY = Buffer.from(
  'cashless-vendor-code-hmac-key-de-test-uniquement-00',
  'utf8',
);
const TEST_VENDOR_PIN_CALL_KEY = Buffer.from(
  'cashless-vendor-pin-call-key-de-test-uniquement-000',
  'utf8',
);
/** Clé d'IBAN de test (32 octets), hors production seulement : sa valeur est publique. */
const TEST_IBAN_KEY = Buffer.from('cashless-iban-key-de-test-uniq-0', 'utf8');
/** Clé SMTP de test (32 octets), hors production seulement : sa valeur est publique. */
const TEST_SMTP_KEY = Buffer.from('cashless-smtp-key-de-test-uniq-0', 'utf8');
/** Clé des reçus de test (32 octets), hors production seulement : sa valeur est publique. */
const TEST_RECEIPT_KEY = Buffer.from('cashless-receipt-key-de-test-u-0', 'utf8');
/** Clé de la photo du profil de test (32 octets), hors production seulement : sa valeur est publique. */
const TEST_PROFILE_KEY = Buffer.from('cashless-profile-key-de-test-u-0', 'utf8');

/** Les secrets de test : refusés en production même posés explicitement (ex. `env.sh` sourcé par erreur). */
const TEST_HMAC_KEYS = [
  TEST_CLAIM_CODE_HMAC_KEY,
  TEST_IDEMPOTENCY_HMAC_KEY,
  TEST_ENROLLMENT_CODE_HMAC_KEY,
  TEST_VENDOR_PIN_SECRET,
  TEST_VENDOR_PIN_IDEMPOTENCY_SECRET,
  TEST_CUSTOMER_AUTH_HMAC_KEY,
  TEST_VENDOR_PIN_CALL_KEY,
  TEST_VENDOR_CODE_HMAC_KEY,
];

/**
 * Secret HMAC lu dans `name` : 32 octets au moins, en hexadécimal ou en base64. Obligatoire en production, où les
 * secrets de test sont refusés ; hors production, `testKey` par défaut.
 */
function hmacKey(
  env: NodeJS.ProcessEnv,
  name: string,
  purpose: string,
  production: boolean,
  testKey: Buffer,
): Buffer {
  const raw = env[name];
  if (!raw) {
    if (production)
      throw new Error(`${name} manquant : secret ${purpose} obligatoire en production`);
    return testKey;
  }
  const key =
    /^[0-9a-fA-F]+$/.test(raw) && raw.length % 2 === 0
      ? Buffer.from(raw, 'hex')
      : Buffer.from(raw, 'base64');
  if (key.length < 32) throw new Error(`${name} : 32 octets au moins attendus`);
  if (production && TEST_HMAC_KEYS.some((test) => test.equals(key)))
    throw new Error(`${name} : secret de test refusé en production`);
  return key;
}

/** `CLAIM_CODE_HMAC_KEY` : 32 octets au moins, en hexadécimal ou en base64. Obligatoire en production. */
function claimCodeHmacKey(env: NodeJS.ProcessEnv, production: boolean): Buffer {
  return hmacKey(
    env,
    'CLAIM_CODE_HMAC_KEY',
    'de l’empreinte des codes de rattachement',
    production,
    TEST_CLAIM_CODE_HMAC_KEY,
  );
}

function tagDekCacheSeconds(value: string | undefined): number {
  if (value === undefined || value === '') return 300;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 300) {
    throw new Error(`TAG_DEK_CACHE_SECONDS : entier de 0 à 300 attendu (reçu « ${value} »)`);
  }
  return parsed;
}

/**
 * Nom de domaine seul (ni schéma, ni chemin) : il est imprimé tel quel dans le QR de chaque
 * bracelet. Obligatoire en production dès le chargement (RISK-4) : il n'était refusé qu'à la
 * première génération de codes.
 */
function claimCodeDomain(value: string | undefined, production: boolean): string {
  if (value === undefined || value === '') {
    if (production) {
      throw new Error(
        'CLAIM_CODE_DOMAIN manquant : domaine des liens imprimés sur les bracelets, ' +
          'obligatoire en production',
      );
    }
    return 'pay.cashless.test';
  }
  if (!/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(value)) {
    throw new Error(`CLAIM_CODE_DOMAIN : nom de domaine attendu (reçu « ${value} »)`);
  }
  return value.toLowerCase();
}

/** Plus grand nombre de sauts admis : au-delà, c'est une erreur de configuration, pas un déploiement réel. */
export const MAX_TRUST_PROXY_HOPS = 5;

/**
 * `TRUST_PROXY_HOPS` : entier de 0 à 5. En production, absent ou vide = refus de démarrer (pas de défaut permissif :
 * une valeur trop haute rendrait `X-Forwarded-For` falsifiable, une valeur trop basse confondrait tous les clients
 * avec le répartiteur). Hors production : 0 par défaut (adresse de la connexion, `X-Forwarded-For` ignoré).
 */
function trustProxyHops(value: string | undefined, production: boolean): number {
  if (value === undefined || value === '') {
    if (production) {
      throw new Error(
        'TRUST_PROXY_HOPS manquant : nombre de répartiteurs de confiance devant l’API obligatoire en production (0 sans répartiteur)',
      );
    }
    return 0;
  }
  if (!/^[0-9]+$/.test(value) || Number(value) > MAX_TRUST_PROXY_HOPS) {
    throw new Error(
      `TRUST_PROXY_HOPS : entier de 0 à ${MAX_TRUST_PROXY_HOPS} attendu (reçu « ${value} »)`,
    );
  }
  return Number(value);
}

/**
 * Référence de la clé d'emballage des clés de données (RISK-4) : obligatoire en production, défaut
 * de test ailleurs.
 */
function tagWrappingKeyRef(value: string | undefined, production: boolean): string {
  if (value) return value;
  if (production) {
    throw new Error(
      'TAG_WRAPPING_KEY_REF manquant : clé d’emballage des clés de données, ' +
        'obligatoire en production',
    );
  }
  return 'fake-kms:wrap:test';
}

// ----- Mission identite-enrolement-terminaux -----

/** Valeurs hors production (tests, poste local) des réglages des terminaux ; publiques, jamais servies en production. */
const TEST_DEVICE_SETTINGS = {
  DEVICE_TOKEN_ISSUER: 'https://api.cashless.test',
  ANDROID_APP_PACKAGE: 'org.cashless.terminal',
  // SHA-256 de « cashless-terminal-test-signing » : empreinte du certificat de signature de l'app de test.
  ANDROID_APP_SIGNING_DIGESTS: '7d51f416c76adade6809a73c4308b8fec0b742b2a6d3011edab8dda18d17ffb6',
  IOS_TEAM_ID: 'TESTTEAM01',
  IOS_BUNDLE_ID: 'org.cashless.terminal',
  // Serveurs HTTPS de test : `localhost` et 127.0.0.1, sur un port tiré à chaque test.
  DEVICE_REQUEST_AUTHORITIES: 'localhost:*,127.0.0.1:*',
} as const;

/** Réglage texte : obligatoire en production, valeur de test ailleurs. */
function required(
  env: NodeJS.ProcessEnv,
  name: keyof typeof TEST_DEVICE_SETTINGS,
  purpose: string,
  production: boolean,
): string {
  const value = env[name];
  if (value) return value;
  if (production) throw new Error(`${name} manquant : ${purpose} obligatoire en production`);
  return TEST_DEVICE_SETTINGS[name];
}

/** Chemin de fichier : obligatoire en production, absent (`null`) ailleurs s'il n'est pas posé. */
function filePath(
  env: NodeJS.ProcessEnv,
  name: string,
  purpose: string,
  production: boolean,
): string | null {
  const value = env[name];
  if (value) return value;
  if (production) throw new Error(`${name} manquant : ${purpose} obligatoire en production`);
  return null;
}

/**
 * Durée maximale du jeton d'appareil en production, en secondes : 15 min (spécification, contrat ;
 * DRIFT-2 de la revue post-fusion de la mission 5a). Au-delà, refus de démarrer.
 */
export const DEVICE_TOKEN_TTL_MAX_PRODUCTION = 900;

/** Entier borné : obligatoire en production, `testValue` ailleurs. */
function boundedInt(
  env: NodeJS.ProcessEnv,
  name: string,
  bounds: { min: number; max: number; test: number },
  production: boolean,
): number {
  const value = env[name];
  if (value === undefined || value === '') {
    if (production)
      throw new Error(
        `${name} manquant : entier de ${bounds.min} à ${bounds.max} obligatoire en production`,
      );
    return bounds.test;
  }
  if (!/^[0-9]+$/.test(value) || Number(value) < bounds.min || Number(value) > bounds.max)
    throw new Error(
      `${name} : entier de ${bounds.min} à ${bounds.max} attendu (reçu « ${value} »)`,
    );
  return Number(value);
}

/** Entier facultatif borné : `fallback` si la variable est absente ou vide, en production comme ailleurs. */
function optionalInt(
  env: NodeJS.ProcessEnv,
  name: string,
  bounds: { min: number; max: number; default: number },
): number {
  const value = env[name];
  if (value === undefined || value === '') return bounds.default;
  if (!/^[0-9]+$/.test(value) || Number(value) < bounds.min || Number(value) > bounds.max)
    throw new Error(
      `${name} : entier de ${bounds.min} à ${bounds.max} attendu (reçu « ${value} »)`,
    );
  return Number(value);
}

/** `CUSTOMER_OTP_IP_HOURLY_MAX` : 10 par défaut (contrat) ; en production, 10 au plus (FR-020). */
function customerOtpIpHourlyMax(value: string | undefined, production: boolean): number {
  if (value === undefined || value === '') return 10;
  const max = production ? 10 : 100_000;
  if (!/^[0-9]+$/.test(value) || Number(value) < 1 || Number(value) > max)
    throw new Error(
      `CUSTOMER_OTP_IP_HOURLY_MAX : entier de 1 à ${max} attendu (reçu « ${value} »)`,
    );
  return Number(value);
}

/**
 * Région AWS : aucun défaut (SPEC §2.2 : le code ne suppose aucune région ; FR-020, AL-002). Exigée
 * quand `required` : en production, et ailleurs dès qu'un service AWS réel est demandé.
 */
function awsRegion(env: NodeJS.ProcessEnv, required: boolean): string {
  const region = env.AWS_REGION ?? '';
  if (required && region === '')
    throw new Error('AWS_REGION manquant : région AWS à déclarer (aucune valeur par défaut)');
  return region;
}

/** Réglages AWS d'une fabrique qui construit un client réel : refus sans région. */
export function requireAws(aws: AppConfig['aws'] | undefined): AppConfig['aws'] {
  if (!aws?.region)
    throw new Error('AWS_REGION manquant : région AWS à déclarer (aucune valeur par défaut)');
  return aws;
}

/**
 * Transport HTTPS (R-03) : certificat et clé du serveur ensemble ou pas du tout ; l'autorité des terminaux dès que
 * TLS est configuré ; la clé de l'autorité de test jamais en production.
 */
function tlsSettings(
  env: NodeJS.ProcessEnv,
  production: boolean,
): Pick<AppConfig, 'tlsCertFile' | 'tlsKeyFile' | 'deviceCaCertFile' | 'deviceCaFakeKeyFile'> {
  const tlsCertFile = filePath(env, 'TLS_CERT_FILE', 'certificat du serveur HTTPS', production);
  const tlsKeyFile = filePath(env, 'TLS_KEY_FILE', 'clé du serveur HTTPS', production);
  if ((tlsCertFile === null) !== (tlsKeyFile === null))
    throw new Error('TLS_CERT_FILE et TLS_KEY_FILE : les deux ou aucun');
  const deviceCaCertFile = filePath(
    env,
    'DEVICE_CA_CERT_FILE',
    'autorité des terminaux (mTLS)',
    production,
  );
  if (tlsCertFile !== null && deviceCaCertFile === null)
    throw new Error(
      'DEVICE_CA_CERT_FILE manquant : autorité des terminaux obligatoire dès que TLS est configuré',
    );
  const deviceCaFakeKeyFile = env.DEVICE_CA_FAKE_KEY_FILE || null;
  if (production && deviceCaFakeKeyFile !== null)
    throw new Error(
      'DEVICE_CA_FAKE_KEY_FILE posé : clé de l’autorité de test des terminaux interdite en production',
    );
  return { tlsCertFile, tlsKeyFile, deviceCaCertFile, deviceCaFakeKeyFile };
}

/**
 * Écouteur du processus `edge` : certificat et clé ensemble ou pas du tout, port entier de 1 à 65535. L'obligation
 * en production (et celle du port) est vérifiée par le processus `edge` seul, au démarrage.
 */
function edgeSettings(
  env: NodeJS.ProcessEnv,
): Pick<AppConfig, 'edgeTlsCertFile' | 'edgeTlsKeyFile' | 'edgeCaCertFile' | 'edgeListenPort'> {
  const edgeTlsCertFile = env.EDGE_TLS_CERT_FILE || null;
  const edgeTlsKeyFile = env.EDGE_TLS_KEY_FILE || null;
  if ((edgeTlsCertFile === null) !== (edgeTlsKeyFile === null))
    throw new Error('EDGE_TLS_CERT_FILE et EDGE_TLS_KEY_FILE : les deux ou aucun');
  const rawPort = env.EDGE_LISTEN_PORT;
  let edgeListenPort: number | null = null;
  if (rawPort !== undefined && rawPort !== '') {
    edgeListenPort = Number(rawPort);
    if (!Number.isInteger(edgeListenPort) || edgeListenPort <= 0 || edgeListenPort > 65535)
      throw new Error(`EDGE_LISTEN_PORT : port invalide (reçu « ${rawPort} »)`);
  }
  return {
    edgeTlsCertFile,
    edgeTlsKeyFile,
    edgeCaCertFile: env.EDGE_CA_CERT_FILE || null,
    edgeListenPort,
  };
}

/** Empreintes SHA-256 (64 caractères hexadécimaux, `:` admis), au moins une ; rendues en minuscules, sans doublon. */
function signingDigests(raw: string): string[] {
  const digests = raw.split(',').map((digest) => digest.trim().replace(/:/g, '').toLowerCase());
  if (digests.length === 0 || digests.some((digest) => !/^[0-9a-f]{64}$/.test(digest)))
    throw new Error(
      'ANDROID_APP_SIGNING_DIGESTS : liste d’empreintes SHA-256 en hexadécimal attendue, séparées par des virgules',
    );
  return [...new Set(digests)];
}

/** `AAAAMM` (année 2017 et après, mois 01 à 12), comme `osPatchLevel` de KeyDescription. */
function patchLevel(env: NodeJS.ProcessEnv, production: boolean): number {
  const value = env.ANDROID_MIN_PATCH_LEVEL;
  if (value === undefined || value === '') {
    if (production)
      throw new Error(
        'ANDROID_MIN_PATCH_LEVEL manquant : niveau de correctif minimal (AAAAMM) obligatoire en production',
      );
    return 202201;
  }
  const match = /^(20[1-9][0-9])(0[1-9]|1[0-2])$/.exec(value);
  if (!match || Number(match[1]) < 2017)
    throw new Error(`ANDROID_MIN_PATCH_LEVEL : AAAAMM attendu (reçu « ${value} »)`);
  return Number(value);
}

function attestationSettings(
  env: NodeJS.ProcessEnv,
  production: boolean,
): Pick<
  AppConfig,
  | 'androidAttestationRoots'
  | 'androidAppPackage'
  | 'androidAppSigningDigests'
  | 'androidMinPatchLevel'
  | 'iosAppAttestRoot'
  | 'iosTeamId'
  | 'iosBundleId'
  | 'iosAppAttestEnvironment'
> {
  const androidAppPackage = required(
    env,
    'ANDROID_APP_PACKAGE',
    'paquet de l’application terminal Android',
    production,
  );
  if (!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(androidAppPackage))
    throw new Error(`ANDROID_APP_PACKAGE : nom de paquet attendu (reçu « ${androidAppPackage} »)`);
  const iosTeamId = required(env, 'IOS_TEAM_ID', 'identifiant d’équipe Apple', production);
  if (!/^[A-Z0-9]{10}$/.test(iosTeamId))
    throw new Error(`IOS_TEAM_ID : 10 caractères A-Z ou 0-9 attendus (reçu « ${iosTeamId} »)`);
  const iosBundleId = required(
    env,
    'IOS_BUNDLE_ID',
    'identifiant de l’application iOS',
    production,
  );
  if (!/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(iosBundleId))
    throw new Error(`IOS_BUNDLE_ID : identifiant d’application attendu (reçu « ${iosBundleId} »)`);
  return {
    androidAttestationRoots: filePath(
      env,
      'ANDROID_ATTESTATION_ROOTS',
      'racines Google de l’attestation Android',
      production,
    ),
    androidAppPackage,
    androidAppSigningDigests: signingDigests(
      required(
        env,
        'ANDROID_APP_SIGNING_DIGESTS',
        'empreintes de signature de l’application Android',
        production,
      ),
    ),
    androidMinPatchLevel: patchLevel(env, production),
    iosAppAttestRoot: filePath(
      env,
      'IOS_APP_ATTEST_ROOT',
      'racine Apple App Attestation',
      production,
    ),
    iosTeamId,
    iosBundleId,
    iosAppAttestEnvironment: iosAppAttestEnvironment(env.IOS_APP_ATTEST_ENVIRONMENT, production),
  };
}

/**
 * `IOS_APP_ATTEST_ENVIRONMENT` : `production` ou `development`. En production, seul `production` est admis (une
 * attestation `appattestdevelop` vient d'une app signée pour le développement, R-06) ; `development` hors production.
 */
function iosAppAttestEnvironment(
  value: string | undefined,
  production: boolean,
): IosAppAttestEnvironment {
  if (value === undefined || value === '') {
    if (production)
      throw new Error(
        'IOS_APP_ATTEST_ENVIRONMENT manquant : environnement App Attest obligatoire en production',
      );
    return 'development';
  }
  if (!IOS_APP_ATTEST_ENVIRONMENTS.includes(value as IosAppAttestEnvironment))
    throw new Error(
      `IOS_APP_ATTEST_ENVIRONMENT : ${IOS_APP_ATTEST_ENVIRONMENTS.join(' ou ')} attendu (reçu « ${value} »)`,
    );
  if (production && value !== 'production')
    throw new Error('IOS_APP_ATTEST_ENVIRONMENT : « production » exigé en production');
  return value as IosAppAttestEnvironment;
}

/** Les secrets du serveur (HMAC et argon2) sont distincts deux à deux : un secret partagé lierait des empreintes sans rapport. */
function assertDistinctHmacKeys(keys: Record<string, Buffer>): void {
  const entries = Object.entries(keys);
  for (let i = 0; i < entries.length; i += 1)
    for (let j = i + 1; j < entries.length; j += 1)
      if (entries[i]![1].equals(entries[j]![1]))
        throw new Error(`${entries[i]![0]} et ${entries[j]![0]} : secrets distincts attendus`);
}

/**
 * `VENDOR_PIN_CALL_KEY` : clé de l'appel interne vers le processus `vendor-pin` (API et processus,
 * même clé).
 */
function vendorPinCallKeyOf(env: NodeJS.ProcessEnv, production: boolean): Buffer {
  return hmacKey(
    env,
    'VENDOR_PIN_CALL_KEY',
    'de l’appel interne vers le processus du PIN des vendeurs',
    production,
    TEST_VENDOR_PIN_CALL_KEY,
  );
}

/**
 * `VENDOR_PIN_URL` : origine du processus `vendor-pin`, sans chemin, requête, fragment ni
 * identifiants. Hors
 * production, défaut local ; en production, absente : `''` (le client refuse de démarrer) et
 * `https:` seul accepté
 * (le PIN voyage dans le corps de l'appel).
 */
function vendorPinUrl(value: string | undefined, production: boolean): string {
  if (value === undefined || value === '') return production ? '' : 'http://127.0.0.1:3003';
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('VENDOR_PIN_URL : URL invalide');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:')
    throw new Error('VENDOR_PIN_URL : http ou https attendu');
  if (production && url.protocol !== 'https:')
    throw new Error('VENDOR_PIN_URL : https obligatoire en production');
  if (url.username || url.password)
    throw new Error('VENDOR_PIN_URL : aucun identifiant attendu dans l’URL');
  if (url.pathname !== '/' || url.search || url.hash || /[?#]/.test(value))
    throw new Error('VENDOR_PIN_URL : origine seule attendue (ni chemin, requête, ni fragment)');
  return url.origin;
}

const IBAN_KID = /^[A-Za-z0-9_-]{1,32}$/;
const STRICT_BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * Anneau de clés d'IBAN (`IBAN_KEYRING` : `kid:base64(32 octets)[,…]`, `IBAN_ACTIVE_KID`).
 * Décodage strict (32 octets
 * exactement, ré-encodage identique) ; en production, anneau et `kid` actif obligatoires, clé de
 * test refusée même
 * posée. Aucun message ne reproduit une clé ni un élément de l'anneau.
 */
function ibanKeyring(
  env: NodeJS.ProcessEnv,
  production: boolean,
): { ibanKeyring: ReadonlyMap<string, Buffer>; ibanActiveKid: string } {
  const raw = env.IBAN_KEYRING;
  const ring = new Map<string, Buffer>();
  if (!raw) {
    if (production)
      throw new Error('IBAN_KEYRING manquant : anneau de clés d’IBAN obligatoire en production');
    ring.set('test', TEST_IBAN_KEY);
  } else {
    raw.split(',').forEach((item, index) => {
      const at = `IBAN_KEYRING : élément ${index + 1}`;
      const colon = item.indexOf(':');
      if (colon < 0) throw new Error(`${at} sans « : » (attendu kid:clé en base64)`);
      const kid = item.slice(0, colon);
      const encoded = item.slice(colon + 1);
      if (!IBAN_KID.test(kid))
        throw new Error(`${at} : kid invalide (1 à 32 caractères parmi A-Z a-z 0-9 _ -)`);
      if (ring.has(kid)) throw new Error(`${at} : kid en double`);
      const key = STRICT_BASE64.test(encoded) ? Buffer.from(encoded, 'base64') : Buffer.alloc(0);
      if (
        key.length !== 32 ||
        key.toString('base64').replace(/=+$/, '') !== encoded.replace(/=+$/, '')
      )
        throw new Error(`${at} : clé de 32 octets en base64 attendue`);
      if (production && key.equals(TEST_IBAN_KEY))
        throw new Error('IBAN_KEYRING : clé de test refusée en production');
      ring.set(kid, key);
    });
  }
  const active = env.IBAN_ACTIVE_KID;
  if (!active) {
    if (raw || production)
      throw new Error('IBAN_ACTIVE_KID manquant : kid actif de l’anneau d’IBAN obligatoire');
  }
  const ibanActiveKid = active || 'test';
  if (!ring.has(ibanActiveKid))
    throw new Error('IBAN_ACTIVE_KID : doit désigner un kid de IBAN_KEYRING');
  return { ibanKeyring: ring, ibanActiveKid };
}

/**
 * Anneau de clés du mot de passe SMTP (`SMTP_KEYRING`, `SMTP_ACTIVE_KID`) : mêmes règles que l'anneau d'IBAN
 * (décodage strict, 32 octets, production obligatoire, clé de test refusée). Dupliqué, non factorisé : les
 * messages d'erreur de l'IBAN sont figés par des tests.
 */
function smtpKeyring(
  env: NodeJS.ProcessEnv,
  production: boolean,
): { smtpKeyring: ReadonlyMap<string, Buffer>; smtpActiveKid: string } {
  const raw = env.SMTP_KEYRING;
  const ring = new Map<string, Buffer>();
  if (!raw) {
    if (production)
      throw new Error('SMTP_KEYRING manquant : anneau de clés SMTP obligatoire en production');
    ring.set('test', TEST_SMTP_KEY);
  } else {
    raw.split(',').forEach((item, index) => {
      const at = `SMTP_KEYRING : élément ${index + 1}`;
      const colon = item.indexOf(':');
      if (colon < 0) throw new Error(`${at} sans « : » (attendu kid:clé en base64)`);
      const kid = item.slice(0, colon);
      const encoded = item.slice(colon + 1);
      if (!IBAN_KID.test(kid))
        throw new Error(`${at} : kid invalide (1 à 32 caractères parmi A-Z a-z 0-9 _ -)`);
      if (ring.has(kid)) throw new Error(`${at} : kid en double`);
      const key = STRICT_BASE64.test(encoded) ? Buffer.from(encoded, 'base64') : Buffer.alloc(0);
      if (
        key.length !== 32 ||
        key.toString('base64').replace(/=+$/, '') !== encoded.replace(/=+$/, '')
      )
        throw new Error(`${at} : clé de 32 octets en base64 attendue`);
      if (production && key.equals(TEST_SMTP_KEY))
        throw new Error('SMTP_KEYRING : clé de test refusée en production');
      ring.set(kid, key);
    });
  }
  const active = env.SMTP_ACTIVE_KID;
  if (!active) {
    if (raw || production)
      throw new Error('SMTP_ACTIVE_KID manquant : kid actif de l’anneau SMTP obligatoire');
  }
  const smtpActiveKid = active || 'test';
  if (!ring.has(smtpActiveKid))
    throw new Error('SMTP_ACTIVE_KID : doit désigner un kid de SMTP_KEYRING');
  return { smtpKeyring: ring, smtpActiveKid };
}

/**
 * Anneau de clés de la photo du profil (`PROFILE_KEYRING`, `PROFILE_ACTIVE_KID`) : mêmes règles que l'anneau SMTP
 * (décodage strict, 32 octets, production obligatoire, clé de test refusée). Dupliqué de `smtpKeyring`, non
 * factorisé : les messages d'erreur des autres anneaux sont figés par des tests.
 *
 * Hors de `loadConfig` (revue post-fusion de K, M2) : OP-N326 n'accepte l'anneau que dans le processus public.
 * Seul `ProfileVaultModule`, importé par `AppModule` (processus public), l'appelle ; les autres processus ne le
 * lisent ni ne l'exigent. Garde : `test/unit/profile/vault/profile-keyring-scope.spec.ts`.
 */
export function profileKeyringSettings(env: NodeJS.ProcessEnv = process.env): {
  profileKeyring: ReadonlyMap<string, Buffer>;
  profileActiveKid: string;
} {
  const production = nodeEnv(env.NODE_ENV) === 'production';
  const raw = env.PROFILE_KEYRING;
  const ring = new Map<string, Buffer>();
  if (!raw) {
    if (production)
      throw new Error(
        'PROFILE_KEYRING manquant : anneau de clés de la photo obligatoire en production',
      );
    ring.set('test', TEST_PROFILE_KEY);
  } else {
    raw.split(',').forEach((item, index) => {
      const at = `PROFILE_KEYRING : élément ${index + 1}`;
      const colon = item.indexOf(':');
      if (colon < 0) throw new Error(`${at} sans « : » (attendu kid:clé en base64)`);
      const kid = item.slice(0, colon);
      const encoded = item.slice(colon + 1);
      if (!IBAN_KID.test(kid))
        throw new Error(`${at} : kid invalide (1 à 32 caractères parmi A-Z a-z 0-9 _ -)`);
      if (ring.has(kid)) throw new Error(`${at} : kid en double`);
      const key = STRICT_BASE64.test(encoded) ? Buffer.from(encoded, 'base64') : Buffer.alloc(0);
      if (
        key.length !== 32 ||
        key.toString('base64').replace(/=+$/, '') !== encoded.replace(/=+$/, '')
      )
        throw new Error(`${at} : clé de 32 octets en base64 attendue`);
      if (production && key.equals(TEST_PROFILE_KEY))
        throw new Error('PROFILE_KEYRING : clé de test refusée en production');
      ring.set(kid, key);
    });
  }
  const active = env.PROFILE_ACTIVE_KID;
  if (!active) {
    if (raw || production)
      throw new Error(
        'PROFILE_ACTIVE_KID manquant : kid actif de l’anneau de la photo obligatoire',
      );
  }
  const profileActiveKid = active || 'test';
  if (!ring.has(profileActiveKid))
    throw new Error('PROFILE_ACTIVE_KID : doit désigner un kid de PROFILE_KEYRING');
  return { profileKeyring: ring, profileActiveKid };
}

/**
 * Anneau de clés des photos de reçus « Autre » (`RECEIPT_KEYRING`, `RECEIPT_ACTIVE_KID`, ADR-352) :
 * mêmes règles que l'anneau SMTP (décodage strict, 32 octets, production obligatoire, clé de test
 * refusée). Dupliqué, non factorisé : les messages d'erreur des autres anneaux sont figés par des
 * tests.
 *
 * Hors de `loadConfig` : OP-N324 n'accepte l'anneau que dans le processus public. Seul
 * `ReceiptVaultModule`, importé par `AppModule`, l'appelle ; les autres processus, dont la
 * maintenance qui efface les photos, ne le lisent ni ne l'exigent. Garde :
 * `test/unit/receipts/receipt-config.spec.ts`.
 */
export function receiptKeyringSettings(env: NodeJS.ProcessEnv = process.env): {
  receiptKeyring: ReadonlyMap<string, Buffer>;
  receiptActiveKid: string;
} {
  const production = nodeEnv(env.NODE_ENV) === 'production';
  const raw = env.RECEIPT_KEYRING;
  const ring = new Map<string, Buffer>();
  if (!raw) {
    if (production)
      throw new Error(
        'RECEIPT_KEYRING manquant : anneau de clés des reçus obligatoire en production',
      );
    ring.set('test', TEST_RECEIPT_KEY);
  } else {
    raw.split(',').forEach((item, index) => {
      const at = `RECEIPT_KEYRING : élément ${index + 1}`;
      const colon = item.indexOf(':');
      if (colon < 0) throw new Error(`${at} sans « : » (attendu kid:clé en base64)`);
      const kid = item.slice(0, colon);
      const encoded = item.slice(colon + 1);
      if (!IBAN_KID.test(kid))
        throw new Error(`${at} : kid invalide (1 à 32 caractères parmi A-Z a-z 0-9 _ -)`);
      if (ring.has(kid)) throw new Error(`${at} : kid en double`);
      const key = STRICT_BASE64.test(encoded) ? Buffer.from(encoded, 'base64') : Buffer.alloc(0);
      if (
        key.length !== 32 ||
        key.toString('base64').replace(/=+$/, '') !== encoded.replace(/=+$/, '')
      )
        throw new Error(`${at} : clé de 32 octets en base64 attendue`);
      if (production && key.equals(TEST_RECEIPT_KEY))
        throw new Error('RECEIPT_KEYRING : clé de test refusée en production');
      ring.set(kid, key);
    });
  }
  const active = env.RECEIPT_ACTIVE_KID;
  if (!active) {
    if (raw || production)
      throw new Error('RECEIPT_ACTIVE_KID manquant : kid actif de l’anneau des reçus obligatoire');
  }
  const receiptActiveKid = active || 'test';
  if (!ring.has(receiptActiveKid))
    throw new Error('RECEIPT_ACTIVE_KID : doit désigner un kid de RECEIPT_KEYRING');
  return { receiptKeyring: ring, receiptActiveKid };
}

/** Stockage des photos (ADR-417) : `PHOTO_STORE`, `PHOTO_STORE_BUCKET`, `PHOTO_STORE_DIR`. */
export interface PhotoStoreSettings {
  production: boolean;
  /** Hors production : `fake` par défaut ; en production : absent = `real`, `fake` = refus. */
  mode: ExternalMode;
  bucket: string | null;
  /** Dossier du faux, absolu ; le même pour les deux processus d'un poste. */
  dir: string;
  /** Compartiment des scellements : jamais celui des photos. */
  sealBucket: string | null;
  aws: { region: string; endpoint: string | null };
}

/**
 * Hors de `loadConfig`, comme les anneaux des photos : seuls les processus qui touchent au stockage
 * la lisent (`photo-store.module.ts`). `AWS_ENDPOINT_URL` en production est refusé par `loadConfig`.
 */
export function photoStoreSettings(env: NodeJS.ProcessEnv = process.env): PhotoStoreSettings {
  const production = nodeEnv(env.NODE_ENV) === 'production';
  const mode = externalMode(env, 'PHOTO_STORE', production);
  const dir = env.PHOTO_STORE_DIR || join(tmpdir(), 'cashless-photo-store');
  if (!isAbsolute(dir)) throw new Error('PHOTO_STORE_DIR : chemin absolu attendu');
  return {
    production,
    mode,
    bucket: env.PHOTO_STORE_BUCKET || null,
    dir,
    sealBucket: env.SEAL_COPY_BUCKET || null,
    aws: {
      region: awsRegion(env, production || mode === 'real'),
      endpoint: env.AWS_ENDPOINT_URL || null,
    },
  };
}

const PIN_PROCESS_OTHER_SECRETS = [
  'VENDOR_PIN_IDEMPOTENCY_SECRET',
  'CLAIM_CODE_HMAC_KEY',
  'IDEMPOTENCY_HMAC_KEY',
  'ENROLLMENT_CODE_HMAC_KEY',
  'CUSTOMER_AUTH_HMAC_KEY',
] as const;

/**
 * Réglages du processus `vendor-pin` (WP06) : seul lecteur de `VENDOR_PIN_SECRET`. Ne charge rien
 * d'autre (ni OIDC,
 * ni certificats, ni anneau d'IBAN). Les autres secrets, s'ils figurent dans l'environnement (une
 * seule machine),
 * doivent être distincts.
 */
export function vendorPinSettings(env: NodeJS.ProcessEnv = process.env): {
  production: boolean;
  port: number;
  vendorPinSecret: Buffer;
  vendorPinCallKey: Buffer;
  pinDatabaseUrl: string;
} {
  const production = nodeEnv(env.NODE_ENV) === 'production';
  const vendorPinSecret = hmacKey(
    env,
    'VENDOR_PIN_SECRET',
    'de l’empreinte des PIN des vendeurs',
    production,
    TEST_VENDOR_PIN_SECRET,
  );
  const vendorPinCallKey = vendorPinCallKeyOf(env, production);
  const others: Record<string, Buffer> = {};
  for (const name of PIN_PROCESS_OTHER_SECRETS)
    if (env[name]) others[name] = hmacKey(env, name, '', production, Buffer.alloc(0));
  assertDistinctHmacKeys({
    VENDOR_PIN_SECRET: vendorPinSecret,
    VENDOR_PIN_CALL_KEY: vendorPinCallKey,
    ...others,
  });
  const pinDatabaseUrl =
    env.DATABASE_URL_PIN || (production ? '' : LOCAL_TAG_URLS.DATABASE_URL_PIN);
  if (!pinDatabaseUrl)
    throw new Error(
      'DATABASE_URL_PIN manquant : chaîne de connexion du rôle cashless_pin ' +
        'obligatoire en production',
    );
  return {
    production,
    port: positiveInt('VENDOR_PIN_PORT', env.VENDOR_PIN_PORT, 3003),
    vendorPinSecret,
    vendorPinCallKey,
    pinDatabaseUrl,
  };
}

/**
 * Configuration lue par la seule commande d'exploitation de réémission des codes de rattachement
 * (jamais `loadConfig` : ni OIDC ni autre secret). Rôle `cashless_claimadmin`, jamais `cashless_app`.
 */
export function claimAdminSettings(env: NodeJS.ProcessEnv = process.env): {
  production: boolean;
  claimCodeHmacKey: Buffer;
  claimCodeKeyVersion: number;
  claimCodeDomain: string;
  claimAdminDatabaseUrl: string;
} {
  const production = nodeEnv(env.NODE_ENV) === 'production';
  const claimAdminDatabaseUrl =
    env.DATABASE_URL_CLAIMADMIN || (production ? '' : LOCAL_TAG_URLS.DATABASE_URL_CLAIMADMIN);
  if (!claimAdminDatabaseUrl)
    throw new Error(
      'DATABASE_URL_CLAIMADMIN manquant : chaîne de connexion du rôle cashless_claimadmin ' +
        'obligatoire en production',
    );
  return {
    production,
    claimCodeHmacKey: claimCodeHmacKey(env, production),
    claimCodeKeyVersion: optionalInt(env, 'CLAIM_CODE_HMAC_KEY_VERSION', {
      min: 1,
      max: 32767,
      default: 1,
    }),
    claimCodeDomain: claimCodeDomain(env.CLAIM_CODE_DOMAIN, production),
    claimAdminDatabaseUrl,
  };
}

/** Réglages ajoutés par la mission des terminaux. */
type DeviceSettings = Pick<
  AppConfig,
  | 'tlsCertFile'
  | 'tlsKeyFile'
  | 'deviceCaCertFile'
  | 'deviceCaFakeKeyFile'
  | 'deviceTokenIssuer'
  | 'deviceTokenTtlSeconds'
  | 'deviceRefreshTokenTtlDays'
  | 'deviceCertValidityDays'
  | 'androidAttestationRoots'
  | 'androidAppPackage'
  | 'androidAppSigningDigests'
  | 'androidMinPatchLevel'
  | 'iosAppAttestRoot'
  | 'iosTeamId'
  | 'iosBundleId'
  | 'iosAppAttestEnvironment'
  | 'idempotencyHmacKey'
  | 'enrollmentCodeHmacKey'
  | 'vendorPinCallKey'
  | 'vendorPinIdempotencySecret'
  | 'customerAuthHmacKey'
  | 'customerOtpIpHourlyMax'
  | 'clockToleranceSeconds'
  | 'deviceRequestAuthorities'
>;

function deviceSettings(
  env: NodeJS.ProcessEnv,
  production: boolean,
  claimKey: Buffer,
): DeviceSettings {
  const idempotencyHmacKey = hmacKey(
    env,
    'IDEMPOTENCY_HMAC_KEY',
    'de l’empreinte des requêtes idempotentes',
    production,
    TEST_IDEMPOTENCY_HMAC_KEY,
  );
  const enrollmentCodeHmacKey = hmacKey(
    env,
    'ENROLLMENT_CODE_HMAC_KEY',
    'de l’empreinte des codes d’enrôlement',
    production,
    TEST_ENROLLMENT_CODE_HMAC_KEY,
  );
  const vendorPinCallKey = vendorPinCallKeyOf(env, production);
  // ADR-126 : second secret argon2, pour le dérivé du PIN de l'empreinte d'idempotence.
  const vendorPinIdempotencySecret = hmacKey(
    env,
    'VENDOR_PIN_IDEMPOTENCY_SECRET',
    'du dérivé du PIN dans l’empreinte d’idempotence',
    production,
    TEST_VENDOR_PIN_IDEMPOTENCY_SECRET,
  );
  const customerAuthHmacKey = hmacKey(
    env,
    'CUSTOMER_AUTH_HMAC_KEY',
    'des jetons et des codes des festivaliers',
    production,
    TEST_CUSTOMER_AUTH_HMAC_KEY,
  );
  assertDistinctHmacKeys({
    CUSTOMER_AUTH_HMAC_KEY: customerAuthHmacKey,
    CLAIM_CODE_HMAC_KEY: claimKey,
    IDEMPOTENCY_HMAC_KEY: idempotencyHmacKey,
    ENROLLMENT_CODE_HMAC_KEY: enrollmentCodeHmacKey,
    VENDOR_PIN_CALL_KEY: vendorPinCallKey,
    VENDOR_PIN_IDEMPOTENCY_SECRET: vendorPinIdempotencySecret,
  });
  const deviceTokenIssuer = required(
    env,
    'DEVICE_TOKEN_ISSUER',
    'émetteur des jetons d’appareil',
    production,
  );
  if (/\s/.test(deviceTokenIssuer)) throw new Error('DEVICE_TOKEN_ISSUER : aucun espace attendu');
  return {
    ...tlsSettings(env, production),
    deviceTokenIssuer,
    deviceTokenTtlSeconds: boundedInt(
      env,
      'DEVICE_TOKEN_TTL_SECONDS',
      { min: 60, max: production ? DEVICE_TOKEN_TTL_MAX_PRODUCTION : 3600, test: 900 },
      production,
    ),
    deviceRefreshTokenTtlDays: boundedInt(
      env,
      'DEVICE_REFRESH_TOKEN_TTL_DAYS',
      { min: 1, max: 90, test: 30 },
      production,
    ),
    deviceCertValidityDays: boundedInt(
      env,
      'DEVICE_CERT_VALIDITY_DAYS',
      { min: 1, max: 730, test: 365 },
      production,
    ),
    ...attestationSettings(env, production),
    idempotencyHmacKey,
    enrollmentCodeHmacKey,
    vendorPinCallKey,
    vendorPinIdempotencySecret,
    customerAuthHmacKey,
    customerOtpIpHourlyMax: customerOtpIpHourlyMax(env.CUSTOMER_OTP_IP_HOURLY_MAX, production),
    clockToleranceSeconds: boundedInt(
      env,
      'CLOCK_TOLERANCE_SECONDS',
      { min: 0, max: 300, test: 120 },
      production,
    ),
    deviceRequestAuthorities: requestAuthorities(
      required(env, 'DEVICE_REQUEST_AUTHORITIES', 'autorités des requêtes de terminal', production),
      production,
    ),
  };
}

/**
 * `DEVICE_REQUEST_AUTHORITIES` : `host` ou `host:port`, en minuscules, port 443 retiré (forme de
 * `@authority`, R-04). `host:*` (tout port) refusé en production.
 */
function requestAuthorities(raw: string, production: boolean): string[] {
  const entries = raw.split(',').map((entry) => entry.trim().toLowerCase());
  for (const entry of entries) {
    if (!/^(\[[0-9a-f:.]+\]|[a-z0-9.-]+)(:([0-9]{1,5}|\*))?$/.test(entry))
      throw new Error(`DEVICE_REQUEST_AUTHORITIES : autorité invalide (reçu « ${entry} »)`);
    if (production && entry.endsWith(':*'))
      throw new Error('DEVICE_REQUEST_AUTHORITIES : port joker (« :* ») refusé en production');
  }
  return entries.map((entry) => (entry.endsWith(':443') ? entry.slice(0, -4) : entry));
}

function positiveInt(name: string, value: string | undefined, fallback: number): number {
  if (value === undefined || value === '') return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0)
    throw new Error(`${name} : entier positif attendu (reçu « ${value} »)`);
  return parsed;
}

function httpTimeouts(env: NodeJS.ProcessEnv): HttpTimeouts {
  const http = {
    keepAliveMs: positiveInt('HTTP_KEEP_ALIVE_TIMEOUT_MS', env.HTTP_KEEP_ALIVE_TIMEOUT_MS, 65_000),
    headersMs: positiveInt('HTTP_HEADERS_TIMEOUT_MS', env.HTTP_HEADERS_TIMEOUT_MS, 20_000),
    requestMs: positiveInt('HTTP_REQUEST_TIMEOUT_MS', env.HTTP_REQUEST_TIMEOUT_MS, 120_000),
  };
  if (http.headersMs > http.requestMs)
    throw new Error('HTTP_HEADERS_TIMEOUT_MS : ne doit pas dépasser HTTP_REQUEST_TIMEOUT_MS');
  return http;
}

/** Délai avant jet d'un brouillon non signé : strictement au-delà de l'alarme de 5 min du signataire. */
function orphanDiscardSeconds(value: string | undefined): number {
  const seconds = positiveInt('SNAPSHOT_ORPHAN_DISCARD_SECONDS', value, 600);
  if (seconds <= 300)
    throw new Error(
      `SNAPSHOT_ORPHAN_DISCARD_SECONDS : doit dépasser 300 s, l'alarme du signataire (reçu ${seconds})`,
    );
  return seconds;
}

/**
 * CORS ouvert à toutes les origines (`CORS_ALLOW_ALL=1`, ADR-154) : partage d'un serveur de développement avec des
 * clients web. Refusé au démarrage en production ; sans le réglage, aucun en-tête CORS n'est posé.
 */
export function corsAllowAll(env: NodeJS.ProcessEnv = process.env): boolean {
  const value = env.CORS_ALLOW_ALL;
  if (value === undefined || value === '') return false;
  if (value !== '1') throw new Error(`CORS_ALLOW_ALL : 1 attendu (reçu « ${value} »)`);
  if (nodeEnv(env.NODE_ENV) === 'production')
    throw new Error('CORS_ALLOW_ALL interdit en production');
  return true;
}

/** Mode d'un service externe : `fake` par défaut hors production ; en production, absent = `real`, `fake` refusé. */
function externalMode(env: NodeJS.ProcessEnv, name: string, production: boolean): ExternalMode {
  const value = env[name];
  if (value === undefined || value === '') return production ? 'real' : 'fake';
  if (value !== 'fake' && value !== 'real')
    throw new Error(`${name} : « fake » ou « real » attendu`);
  if (production && value === 'fake')
    throw new Error(`${name} : « fake » refusé en production (aucun faux en production)`);
  return value;
}

const PSP_PROVIDER_NAMES = ['WAVE', 'ORANGE_MONEY', 'PAYDUNYA', 'STRIPE'] as const;

/**
 * `PSP_ADAPTER_MODES` (mission 14n) : `FOURNISSEUR:fake|real` séparés par des virgules. Refusé en production
 * (tout réel y est la règle, essayé et listé fournisseur par fournisseur : `PRODUCTION_ENABLED_SERVICES`).
 */
function pspProviderModesOf(
  env: NodeJS.ProcessEnv,
  production: boolean,
): AppConfig['pspProviderModes'] {
  const raw = env.PSP_ADAPTER_MODES;
  if (raw === undefined || raw.trim() === '') return {};
  if (production)
    throw new Error('PSP_ADAPTER_MODES posé : réglage par fournisseur interdit en production');
  const modes: AppConfig['pspProviderModes'] = {};
  for (const part of raw.split(',')) {
    const [name, mode, ...rest] = part.trim().split(':');
    if (
      rest.length > 0 ||
      !PSP_PROVIDER_NAMES.includes(name as (typeof PSP_PROVIDER_NAMES)[number]) ||
      (mode !== 'fake' && mode !== 'real')
    )
      throw new Error(
        `PSP_ADAPTER_MODES : « FOURNISSEUR:fake|real » attendu (WAVE, ORANGE_MONEY, PAYDUNYA, STRIPE)`,
      );
    const key = name as (typeof PSP_PROVIDER_NAMES)[number];
    if (modes[key] !== undefined) throw new Error(`PSP_ADAPTER_MODES : ${key} répété`);
    modes[key] = mode;
  }
  return modes;
}

/** `PSP_SECRET_STORE=file` et `PSP_SECRET_FILE_DIR` (mission 14n) : hors production seulement. */
function pspSecretFileDirOf(env: NodeJS.ProcessEnv, production: boolean): string | null {
  const dir = env.PSP_SECRET_FILE_DIR;
  const file = env.PSP_SECRET_STORE === 'file';
  if (production && (file || (dir !== undefined && dir !== '')))
    throw new Error(
      'PSP_SECRET_STORE=file ou PSP_SECRET_FILE_DIR posé : coffre fichier interdit en production',
    );
  if (!file) {
    if (dir !== undefined && dir !== '')
      throw new Error('PSP_SECRET_FILE_DIR sans PSP_SECRET_STORE=file');
    return null;
  }
  if (dir === undefined || dir === '' || !isAbsolute(dir))
    throw new Error('PSP_SECRET_FILE_DIR : chemin absolu obligatoire avec PSP_SECRET_STORE=file');
  return dir;
}

/**
 * Adresse de base d'un PSP : `https:` exigé ; hors production, `http://127.0.0.1` ou `http://localhost` permis (faux
 * serveurs de test). Sans identifiants, requête ni fragment ; la barre finale est retirée.
 */
function pspBase(env: NodeJS.ProcessEnv, name: string, fallback: string, production: boolean) {
  return httpsUrl(env, name, production, true) ?? fallback;
}

function httpsUrl(
  env: NodeJS.ProcessEnv,
  name: string,
  production: boolean,
  allowLocalHttp: boolean,
): string | null {
  const value = env[name];
  if (value === undefined || value === '') return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} : URL invalide`);
  }
  const local = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
  const localHttp = allowLocalHttp && !production && url.protocol === 'http:' && local;
  if (url.protocol !== 'https:' && !localHttp)
    throw new Error(
      `${name} : https attendu${allowLocalHttp && !production ? ' (http://127.0.0.1 permis hors production)' : ''}`,
    );
  if (url.username || url.password || url.search || url.hash)
    throw new Error(`${name} : ni identifiants, ni requête, ni fragment attendus`);
  return value.replace(/\/+$/, '');
}

/** Référence KMS : forme seulement (non vide, sans espace, 2 048 caractères au plus) ; la valeur n'est jamais citée. */
function kmsKeyRef(env: NodeJS.ProcessEnv, name: string): string | null {
  const value = env[name];
  if (value === undefined || value === '') return null;
  if (value.length > 2048 || /\s/.test(value))
    throw new Error(`${name} : référence de clé invalide (sans espace, 2048 caractères au plus)`);
  return value;
}

/**
 * Réglages de l'autorité des terminaux et du signataire des jetons (mission 12b-2, `interfaces.md` §2). Aucun
 * fichier n'est lu ici : le contenu est contrôlé par `readAuthorityBundle` et `readTokenJwks`. Les `…_KEY_REF` ne sont
 * exigées que par la fabrique du processus public (`loadConfig` ne connaît pas le processus).
 */
function deviceKeysSettings(
  env: NodeJS.ProcessEnv,
  real: boolean,
): Pick<
  AppConfig,
  | 'deviceCaActiveCertSha256'
  | 'deviceCaKeyRef'
  | 'deviceTokenPublicKeysFile'
  | 'deviceTokenActiveKid'
  | 'deviceTokenKeyRef'
  | 'deviceKeysKmsTimeoutMs'
> {
  const sha = env.DEVICE_CA_ACTIVE_CERT_SHA256 || null;
  if (sha !== null && !/^[0-9a-fA-F]{64}$/.test(sha))
    throw new Error('DEVICE_CA_ACTIVE_CERT_SHA256 : 64 caractères hexadécimaux attendus');
  const keysFile = env.DEVICE_TOKEN_PUBLIC_KEYS_FILE || null;
  const activeKid = env.DEVICE_TOKEN_ACTIVE_KID || null;
  if (real) {
    if (!env.DEVICE_CA_CERT_FILE)
      throw new Error(
        'DEVICE_CA_CERT_FILE manquant : faisceau des autorités obligatoire (DEVICE_KEYS=real)',
      );
    if (sha === null)
      throw new Error(
        'DEVICE_CA_ACTIVE_CERT_SHA256 manquant : empreinte de l’autorité active obligatoire (DEVICE_KEYS=real)',
      );
    if (keysFile === null)
      throw new Error(
        'DEVICE_TOKEN_PUBLIC_KEYS_FILE manquant : JWKS des clés de jetons obligatoire (DEVICE_KEYS=real)',
      );
    if (activeKid === null)
      throw new Error(
        'DEVICE_TOKEN_ACTIVE_KID manquant : kid de la clé active obligatoire (DEVICE_KEYS=real)',
      );
    if (env.DEVICE_CA_FAKE_KEY_FILE)
      throw new Error('DEVICE_CA_FAKE_KEY_FILE posé : clé de test interdite avec DEVICE_KEYS=real');
  }
  return {
    deviceCaActiveCertSha256: sha === null ? null : sha.toLowerCase(),
    deviceCaKeyRef: kmsKeyRef(env, 'DEVICE_CA_KEY_REF'),
    deviceTokenPublicKeysFile: keysFile,
    deviceTokenActiveKid: activeKid,
    deviceTokenKeyRef: kmsKeyRef(env, 'DEVICE_TOKEN_KEY_REF'),
    deviceKeysKmsTimeoutMs: optionalInt(env, 'DEVICE_KEYS_KMS_TIMEOUT_MS', {
      min: 500,
      max: 30000,
      default: 5000,
    }),
  };
}

const WHATSAPP_DEFAULT_VERSION = 'v20.0';
const WHATSAPP_DEFAULT_BASE = 'https://graph.facebook.com';
const NUMERIC_ID = /^[0-9]{5,30}$/;
const TEMPLATE_NAME = /^[a-z0-9_]{1,512}$/;
const TEMPLATE_LANG = /^[a-z]{2}(_[A-Z]{2})?$/;

function optionalSecret(env: NodeJS.ProcessEnv, name: string): Secret | null {
  const value = env[name];
  return value === undefined || value === '' ? null : Secret.of(value);
}

function numericId(env: NodeJS.ProcessEnv, name: string): string | null {
  const value = env[name];
  if (value === undefined || value === '') return null;
  if (!NUMERIC_ID.test(value)) throw new Error(`${name} : identifiant numérique attendu`);
  return value;
}

/** Aucun message d'erreur ne recopie une valeur. */
function fcmSettings(env: NodeJS.ProcessEnv): FcmSettings | null {
  const projectId = env.FCM_PROJECT_ID || '';
  const clientEmail = env.FCM_CLIENT_EMAIL || '';
  const pem = (env.FCM_PRIVATE_KEY || '').replaceAll('\\n', '\n');
  if (!projectId && !clientEmail && !pem) return null;
  if (!/^[a-z][a-z0-9-]{4,29}$/.test(projectId))
    throw new Error('FCM_PROJECT_ID : identifiant de projet Firebase attendu');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail))
    throw new Error('FCM_CLIENT_EMAIL : adresse du compte de service attendue');
  let rsa = false;
  try {
    rsa = createPrivateKey(pem).asymmetricKeyType === 'rsa';
  } catch {
    rsa = false;
  }
  if (!rsa) throw new Error('FCM_PRIVATE_KEY : clé privée RSA au format PEM attendue');
  return { projectId, clientEmail, privateKey: Secret.of(pem) };
}

function whatsappTemplate(
  env: NodeJS.ProcessEnv,
  nameVar: string,
  langVar: string,
): { name: string | null; lang: string } {
  const name = env[nameVar];
  const lang = env[langVar];
  if (name !== undefined && name !== '' && !TEMPLATE_NAME.test(name))
    throw new Error(`${nameVar} : nom de modèle attendu (minuscules, chiffres, « _ »)`);
  if (lang !== undefined && lang !== '' && !TEMPLATE_LANG.test(lang))
    throw new Error(`${langVar} : code de langue attendu (fr, en, pt_BR…)`);
  return { name: name === undefined || name === '' ? null : name, lang: lang || 'fr' };
}

/** Réglages WhatsApp (mission W). Valeurs d'environnement seulement ; les secrets ne sortent que par `reveal()`. */
function whatsappSettings(env: NodeJS.ProcessEnv, production: boolean): WhatsAppSettings {
  const version = env.WHATSAPP_API_VERSION || WHATSAPP_DEFAULT_VERSION;
  if (!/^v[0-9]{1,2}\.[0-9]$/.test(version))
    throw new Error('WHATSAPP_API_VERSION : version de la forme v20.0 attendue');
  return {
    accessToken: optionalSecret(env, 'WHATSAPP_ACCESS_TOKEN'),
    phoneNumberId: numericId(env, 'WHATSAPP_PHONE_NUMBER_ID'),
    wabaId: numericId(env, 'WHATSAPP_WABA_ID'),
    appId: numericId(env, 'WHATSAPP_APP_ID'),
    apiVersion: version,
    apiBase: pspBase(env, 'WHATSAPP_API_BASE', WHATSAPP_DEFAULT_BASE, production),
    appSecret: optionalSecret(env, 'WHATSAPP_APP_SECRET'),
    verifyToken: optionalSecret(env, 'WHATSAPP_VERIFY_TOKEN'),
    otpTemplate: whatsappTemplate(env, 'WHATSAPP_OTP_TEMPLATE_NAME', 'WHATSAPP_OTP_TEMPLATE_LANG'),
    notifyTemplate: whatsappTemplate(
      env,
      'WHATSAPP_NOTIFY_TEMPLATE_NAME',
      'WHATSAPP_NOTIFY_TEMPLATE_LANG',
    ),
    correctionTemplate: whatsappTemplate(
      env,
      'WHATSAPP_CORRECTION_TEMPLATE_NAME',
      'WHATSAPP_CORRECTION_TEMPLATE_LANG',
    ),
    httpTimeoutMs: optionalInt(env, 'WHATSAPP_HTTP_TIMEOUT_MS', {
      min: 1000,
      max: 15000,
      default: 5000,
    }),
  };
}

const KEYCLOAK_ISSUER = /^(https?:\/\/[^?#]+?)\/realms\/([^/?#]+)\/?$/;

function identityAdminSettings(
  env: NodeJS.ProcessEnv,
  issuer: string,
  production: boolean,
): IdentityAdminSettings {
  const match = KEYCLOAK_ISSUER.exec(issuer);
  const override = httpsUrl(env, 'IDENTITY_ADMIN_BASE', production, true);
  const base = (override ?? match?.[1] ?? null)?.replace(/\/+$/, '') ?? null;
  return {
    // En production, jamais le secret du compte de service en clair : adresse non https = non configuré (503).
    baseUrl: base !== null && production && !base.startsWith('https://') ? null : base,
    realm: match ? decodeURIComponent(match[2]!) : null,
    clientId: env.IDENTITY_ADMIN_CLIENT_ID || null,
    clientSecret: optionalSecret(env, 'IDENTITY_ADMIN_CLIENT_SECRET'),
    httpTimeoutMs: optionalInt(env, 'IDENTITY_ADMIN_HTTP_TIMEOUT_MS', {
      min: 1000,
      max: 15000,
      default: 5000,
    }),
  };
}

/** Autres secrets du processus : un secret du royaume des terminaux n'en reprend aucun (interfaces.md §6). */
const OTHER_PROCESS_SECRETS = [
  'IDENTITY_ADMIN_CLIENT_SECRET',
  'WHATSAPP_ACCESS_TOKEN',
  'WHATSAPP_APP_SECRET',
  'WHATSAPP_VERIFY_TOKEN',
  'FCM_PRIVATE_KEY',
  'CLAIM_CODE_HMAC_KEY',
  'IDEMPOTENCY_HMAC_KEY',
  'ENROLLMENT_CODE_HMAC_KEY',
  'CUSTOMER_AUTH_HMAC_KEY',
  'VENDOR_PIN_SECRET',
  'VENDOR_PIN_IDEMPOTENCY_SECRET',
  'VENDOR_PIN_CALL_KEY',
  'CASHIER_CODE_HMAC_KEY',
  'VENDOR_CODE_HMAC_KEY',
] as const;

/** Adresse du royaume des terminaux : absente = refus en production ; https exigé (http local permis hors production). */
function terminalUrl(env: NodeJS.ProcessEnv, name: string, production: boolean): string | null {
  const value = httpsUrl(env, name, production, true);
  if (value === null && production)
    throw new Error(
      `${name} manquant : réglage du royaume des terminaux obligatoire en production`,
    );
  return value;
}

/** Secret d'un client du royaume des terminaux : 32 caractères au moins, distinct de tout autre secret (production). */
function terminalSecret(env: NodeJS.ProcessEnv, name: string, production: boolean): Secret | null {
  const raw = env[name];
  if (raw === undefined || raw === '') {
    if (production)
      throw new Error(
        `${name} manquant : secret du royaume des terminaux obligatoire en production`,
      );
    return null;
  }
  if (production) {
    if (raw.length < 32) throw new Error(`${name} : 32 caractères au moins attendus`);
    for (const other of [...OTHER_PROCESS_SECRETS, ...TERMINAL_SECRET_NAMES])
      if (other !== name && env[other] === raw)
        throw new Error(`${name} : doit différer de ${other}`);
  }
  return Secret.of(raw);
}
const TERMINAL_SECRET_NAMES = [
  'TERMINAL_SESSION_CLIENT_SECRET',
  'TERMINAL_APPROVAL_CLIENT_SECRET',
  'TERMINAL_ADMIN_CLIENT_SECRET',
] as const;

function terminalIdentitySettings(
  env: NodeJS.ProcessEnv,
  oidc: OidcConfig,
  production: boolean,
): TerminalIdentitySettings {
  const rawMode = env.TERMINAL_IDENTITY_MODE;
  if (rawMode === undefined || rawMode === '') {
    if (production)
      throw new Error('TERMINAL_IDENTITY_MODE manquant : « real » obligatoire en production');
  } else if (rawMode !== 'fake' && rawMode !== 'real') {
    throw new Error('TERMINAL_IDENTITY_MODE : « fake » ou « real » attendu');
  } else if (production && rawMode === 'fake') {
    throw new Error(
      'TERMINAL_IDENTITY_MODE : « fake » refusé en production (aucun faux en production)',
    );
  }
  const mode = rawMode === 'real' ? 'real' : production ? 'real' : 'fake';
  const issuer = terminalUrl(env, 'OIDC_TERMINAL_ISSUER', production);
  const jwksUri = terminalUrl(env, 'OIDC_TERMINAL_JWKS_URI', production);
  if (production && issuer === oidc.issuer.replace(/\/+$/, ''))
    throw new Error('OIDC_TERMINAL_ISSUER : doit différer de OIDC_ISSUER (royaume distinct)');
  if (production && jwksUri === oidc.jwksUri.replace(/\/+$/, ''))
    throw new Error('OIDC_TERMINAL_JWKS_URI : doit différer de OIDC_JWKS_URI (royaume distinct)');
  const sessionAudience = env.OIDC_TERMINAL_SESSION_AUDIENCE ?? 'cashless-api';
  if (sessionAudience.trim() === '')
    throw new Error('OIDC_TERMINAL_SESSION_AUDIENCE : valeur non vide attendue');
  const match = issuer === null ? null : KEYCLOAK_ISSUER.exec(issuer);
  const baseUrl = terminalUrl(env, 'TERMINAL_IDP_BASE', production) ?? match?.[1] ?? null;
  const client = (prefix: 'SESSION' | 'APPROVAL' | 'ADMIN'): TerminalClientSettings => ({
    clientId: env[`TERMINAL_${prefix}_CLIENT_ID`] || null,
    clientSecret: terminalSecret(env, `TERMINAL_${prefix}_CLIENT_SECRET`, production),
  });
  const session = client('SESSION');
  const approval = client('APPROVAL');
  const admin = client('ADMIN');
  if (production)
    for (const [name, c] of [
      ['TERMINAL_SESSION_CLIENT_ID', session],
      ['TERMINAL_APPROVAL_CLIENT_ID', approval],
      ['TERMINAL_ADMIN_CLIENT_ID', admin],
    ] as const)
      if (c.clientId === null)
        throw new Error(
          `${name} manquant : client du royaume des terminaux obligatoire en production`,
        );
  return {
    mode,
    issuer,
    jwksUri,
    sessionAudience,
    baseUrl: baseUrl?.replace(/\/+$/, '') ?? null,
    realm: match ? decodeURIComponent(match[2]!) : null,
    session,
    approval,
    admin,
    httpTimeoutMs: optionalInt(env, 'IDENTITY_ADMIN_HTTP_TIMEOUT_MS', {
      min: 1000,
      max: 15000,
      default: 5000,
    }),
  };
}

/** `VENDOR_CODE_HMAC_KEY` : comme `hmacKey`, et en production distincte de tout autre secret HMAC du processus. */
function vendorCodeHmacKeyOf(env: NodeJS.ProcessEnv, production: boolean): Buffer {
  const key = hmacKey(
    env,
    'VENDOR_CODE_HMAC_KEY',
    'de l’empreinte des codes d’activation des vendeurs',
    production,
    TEST_VENDOR_CODE_HMAC_KEY,
  );
  if (production)
    for (const other of OTHER_PROCESS_SECRETS)
      if (other !== 'VENDOR_CODE_HMAC_KEY' && env[other] === env.VENDOR_CODE_HMAC_KEY)
        throw new Error(`VENDOR_CODE_HMAC_KEY : doit différer de ${other}`);
  return key;
}

/** Rétention (en heures) : `minProduction` en production, 1 ailleurs. */
function retentionHours(
  env: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
  minProduction: number,
  production: boolean,
): number {
  return optionalInt(env, name, {
    min: production ? minProduction : 1,
    max: 8760,
    default: fallback,
  });
}

/** Réglages des services externes (mission 12b-1, `interfaces.md` §2). Aucun secret : ils vivent dans le coffre. */
function externalServiceSettings(
  env: NodeJS.ProcessEnv,
  production: boolean,
): Pick<
  AppConfig,
  | 'externalModes'
  | 'pspProviderModes'
  | 'pspSecretFileDir'
  | 'pspCardMinTopup'
  | 'pspHttpTimeoutMs'
  | 'pspBases'
  | 'waveDefaultUrls'
  | 'aws'
  | 'sealCopy'
  | 'whatsapp'
  | 'fcm'
  | 'deviceCaActiveCertSha256'
  | 'deviceCaKeyRef'
  | 'deviceTokenPublicKeysFile'
  | 'deviceTokenActiveKid'
  | 'deviceTokenKeyRef'
  | 'deviceKeysKmsTimeoutMs'
> {
  const pspSecretFileDir = pspSecretFileDirOf(env, production);
  const externalModes: ExternalModes = {
    psp: externalMode(env, 'PSP_ADAPTERS', production),
    // `file` (hors production) : le coffre est un faux de développement, comme `fake` pour les gardes.
    pspSecrets:
      pspSecretFileDir === null ? externalMode(env, 'PSP_SECRET_STORE', production) : 'fake',
    kms: externalMode(env, 'KMS_BACKEND', production),
    sealCopy: externalMode(env, 'SEAL_COPY', production),
    deviceKeys: externalMode(env, 'DEVICE_KEYS', production),
    whatsapp: externalMode(env, 'WHATSAPP', production),
    identityAdmin: externalMode(env, 'IDENTITY_ADMIN', production),
  };
  // Le SDK lit aussi `AWS_ENDPOINT_URL_S3` seul : photos des reçus et copie des scellements.
  for (const name of ['AWS_ENDPOINT_URL', 'AWS_ENDPOINT_URL_S3'] as const)
    if (production && env[name])
      throw new Error(`${name} posé : adresse de service de test interdite en production`);
  const endpoint = env.AWS_ENDPOINT_URL;
  const bucket = env.SEAL_COPY_BUCKET || null;
  // Posé explicitement seulement : en production, `real` par défaut sans seau est refusé plus loin (garde de
  // WP10 : copie des scellements non activée ou seau absent = démarrage refusé), pas ici, pour ne pas empêcher
  // le démarrage des processus qui n'en ont pas besoin (comportement actuel).
  if (env.SEAL_COPY === 'real' && bucket === null)
    throw new Error('SEAL_COPY_BUCKET manquant : seau exigé quand SEAL_COPY=real');
  return {
    externalModes,
    pspProviderModes: pspProviderModesOf(env, production),
    pspSecretFileDir,
    pspCardMinTopup: BigInt(
      optionalInt(env, 'PSP_CARD_MIN_TOPUP_XOF', { min: 1, max: 100000000, default: 500 }),
    ),
    ...deviceKeysSettings(env, externalModes.deviceKeys === 'real'),
    whatsapp: whatsappSettings(env, production),
    fcm: fcmSettings(env),
    pspHttpTimeoutMs: optionalInt(env, 'PSP_HTTP_TIMEOUT_MS', {
      min: 1000,
      max: 30000,
      default: 10000,
    }),
    pspBases: {
      wave: pspBase(env, 'WAVE_API_BASE', 'https://api.wave.com', production),
      paydunya: pspBase(env, 'PAYDUNYA_API_BASE', 'https://app.paydunya.com/api/v1', production),
      stripe: pspBase(env, 'STRIPE_API_BASE', 'https://api.stripe.com', production),
    },
    waveDefaultUrls: {
      success: httpsUrl(env, 'WAVE_DEFAULT_SUCCESS_URL', production, false),
      error: httpsUrl(env, 'WAVE_DEFAULT_ERROR_URL', production, false),
    },
    aws: {
      region: awsRegion(
        env,
        production ||
          [
            externalModes.kms,
            externalModes.pspSecrets,
            externalModes.sealCopy,
            externalModes.deviceKeys,
          ].includes('real'),
      ),
      endpoint: endpoint === undefined || endpoint === '' ? null : endpoint,
    },
    sealCopy: {
      bucket,
      retentionDays: optionalInt(env, 'SEAL_COPY_RETENTION_DAYS', {
        min: 1,
        max: 36500,
        default: 3650,
      }),
    },
  };
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const production = nodeEnv(env.NODE_ENV) === 'production';
  const databaseUrl = env.DATABASE_URL_APP;
  if (!databaseUrl && production) {
    throw new Error(
      'DATABASE_URL_APP manquant : chaîne de connexion du rôle cashless_app obligatoire en production',
    );
  }
  const platformDatabaseUrl = env.DATABASE_URL_PLATFORM;
  if (!platformDatabaseUrl && production) {
    throw new Error(
      'DATABASE_URL_PLATFORM manquant : chaîne de connexion du rôle cashless_platform obligatoire en production',
    );
  }
  // En production, l'absence d'une de ces chaînes n'empêche pas les autres processus de démarrer : c'est le processus
  // qui s'en sert qui la refuse vide (voir processes/).
  const tagUrl = (name: keyof typeof LOCAL_TAG_URLS): string =>
    env[name] || (production ? '' : LOCAL_TAG_URLS[name]);
  const base = env.PROBLEM_TYPE_BASE || 'https://errors.cashless/';
  const claimKey = claimCodeHmacKey(env, production);
  const oidc = loadOidc(env, production);
  return {
    port: positiveInt('PORT', env.PORT, 3000),
    databaseUrl: databaseUrl || LOCAL_DATABASE_URL,
    poolSize: positiveInt('DB_POOL_SIZE', env.DB_POOL_SIZE, 10),
    offlineBatchPoolSize: positiveInt('OFFLINE_BATCH_POOL_SIZE', env.OFFLINE_BATCH_POOL_SIZE, 20),
    platformDatabaseUrl: platformDatabaseUrl || LOCAL_PLATFORM_DATABASE_URL,
    platformPoolSize: positiveInt('DB_PLATFORM_POOL_SIZE', env.DB_PLATFORM_POOL_SIZE, 2),
    dbConnectTimeoutMs: positiveInt('DB_CONNECT_TIMEOUT_MS', env.DB_CONNECT_TIMEOUT_MS, 3_000),
    http: httpTimeouts(env),
    problemTypeBase: base.endsWith('/') ? base : `${base}/`,
    production,
    oidc,
    identityAdmin: identityAdminSettings(env, oidc.issuer, production),
    terminalIdentity: terminalIdentitySettings(env, oidc, production),
    vendorCodeHmacKey: vendorCodeHmacKeyOf(env, production),
    staffSessionRetentionHours: retentionHours(
      env,
      'STAFF_SESSION_RETENTION_HOURS',
      36,
      12,
      production,
    ),
    approvalGrantRetentionHours: retentionHours(
      env,
      'APPROVAL_GRANT_RETENTION_HOURS',
      24,
      1,
      production,
    ),
    tagKeysDatabaseUrl: tagUrl('DATABASE_URL_TAGKEYS'),
    personalizationDatabaseUrl: tagUrl('DATABASE_URL_PERSO'),
    tagCheckDatabaseUrl: tagUrl('DATABASE_URL_TAGCHECK'),
    keyAdminDatabaseUrl: tagUrl('DATABASE_URL_KEYADMIN'),
    edgeDatabaseUrl: tagUrl('DATABASE_URL_EDGE'),
    ...edgeSettings(env),
    maintenanceDatabaseUrl: tagUrl('DATABASE_URL_MAINT'),
    snapshotContentDatabaseUrl: tagUrl('DATABASE_URL_SNAPCONTENT'),
    snapshotPollSeconds: positiveInt('SNAPSHOT_POLL_SECONDS', env.SNAPSHOT_POLL_SECONDS, 1),
    snapshotFullEverySeconds: positiveInt(
      'SNAPSHOT_FULL_EVERY_SECONDS',
      env.SNAPSHOT_FULL_EVERY_SECONDS,
      3600,
    ),
    snapshotOrphanDiscardSeconds: orphanDiscardSeconds(env.SNAPSHOT_ORPHAN_DISCARD_SECONDS),
    snapshotSignerDatabaseUrl: tagUrl('DATABASE_URL_SNAPSIGN'),
    snapshotSigningKeyRef: env.SNAPSHOT_SIGNING_KEY_REF || (production ? '' : 'fake-kms:ecc:test'),
    claimCodeHmacKey: claimKey,
    claimCodeKeyVersion: optionalInt(env, 'CLAIM_CODE_HMAC_KEY_VERSION', {
      min: 1,
      max: 32767,
      default: 1,
    }),
    otpWhatsappTimeoutMs: optionalInt(env, 'OTP_WHATSAPP_TIMEOUT_MS', {
      min: 1000,
      max: 15000,
      default: 10000,
    }),
    otpSmsPrimaryTimeoutMs: optionalInt(env, 'OTP_SMS_PRIMARY_TIMEOUT_MS', {
      min: 1000,
      max: 20000,
      default: 20000,
    }),
    tagDekCacheSeconds: tagDekCacheSeconds(env.TAG_DEK_CACHE_SECONDS),
    tagWrappingKeyRef: tagWrappingKeyRef(env.TAG_WRAPPING_KEY_REF, production),
    claimCodeDomain: claimCodeDomain(env.CLAIM_CODE_DOMAIN, production),
    trustProxyHops: trustProxyHops(env.TRUST_PROXY_HOPS, production),
    staffPhoneSearchPerMinute: optionalInt(env, 'STAFF_PHONE_SEARCH_PER_MINUTE', {
      min: 1,
      max: 1000,
      default: 20,
    }),
    ...deviceSettings(env, production, claimKey),
    vendorPinUrl: vendorPinUrl(env.VENDOR_PIN_URL, production),
    pinDatabaseUrl: tagUrl('DATABASE_URL_PIN'),
    ...ibanKeyring(env, production),
    ...smtpKeyring(env, production),
    mailSmtpReal: env.MAIL_SMTP_REAL === '1',
    ...externalServiceSettings(env, production),
  };
}

/** Préfixe global des routes (contrat : /v1). */
export const API_PREFIX = 'v1';

/** Jeton d'injection de la configuration. */
export const APP_CONFIG = Symbol('APP_CONFIG');
