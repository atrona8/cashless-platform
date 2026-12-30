// Démarrage commun des processus (mission bracelets-nfc) : garde « aucun faux en production » (NFR-010), puis écoute
// HTTPS (ou en clair hors production sans certificat) ou passage des travailleurs. Chaque point d'entrée (`main*.ts`)
// n'est qu'un appel à ces fonctions.
import { readFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { ServerOptions } from 'node:https';
import type {
  INestApplication,
  INestApplicationContext,
  NestApplicationOptions,
  Type,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { mountApiDocs } from '../docs/api-docs';
import {
  API_PREFIX,
  APP_CONFIG,
  corsAllowAll,
  loadConfig,
  type AppConfig,
  type HttpTimeouts,
} from '../config/config';
import { CUSTOMER_IDENTITY } from '../customer-identity/customer-identity.port';
import { readAuthorityBundle } from '../device-keys/public-keys';
import { DEVICE_IDENTITY } from '../device-identity/device-identity.port';
import { OFFLINE_OPERATION_PROCESSOR } from '../offline/batches/batch.types';
import { applyBatchBody } from '../offline/batches/batch-body';
import { applyProfilePhotoBody } from '../profile/self/photo-body';
import { applyDeskTopupBody } from '../topups/desk/desk-body';
import { applyWebhookBody } from '../webhooks/webhook-body';
import { assertEdgeSwitchOpen } from '../db/edge-switch-probe';
import { assertEdgeProcessAllowed } from '../edge/gateway-v2-startup';
import { applyEdgeSyncBody } from '../edge/sync/edge-sync-body';
import { EDGE_SYNC_CENTRAL } from '../edge/sync/edge-sync-central.port';
import { TAP_PROOF_VERIFIER } from '../edge/sync/tap-proof.port';
import { REMINDER_CLOCK } from '../notifications/reminder-clock.port';
import { MAIL_SENDER } from '../operator-settings/mail/mail-sender.port';
import { PLATFORM_SMS_SENDER, SMS_SENDER } from '../operator-settings/sms/sms-sender.port';
import { PUSH_SENDER } from '../notifier/push-sender.port';
import { PSP_ADAPTERS, PSP_SECRET_STORE } from '../psp/psp.tokens';
import {
  OTP_SMS_FALLBACK_PROVIDER,
  OTP_SMS_PRIMARY_PROVIDER,
  OTP_WHATSAPP_PROVIDER,
} from '../customer-auth/otp-providers';
import { SIGN_PORT } from '../kms/kms.ports';
import {
  assertNoFakeInProduction,
  assertSafeTransport,
  KMS_PROVIDER,
} from '../kms/production-guard';
import {
  ATTESTATION_VERIFIER,
  DEVICE_CA,
  EDGE_CA,
  PHOTO_ACCESS,
  PHOTO_ERASER,
  SEAL_COPY,
  TOKEN_SIGNER,
} from '../security/port-tokens';
import { WHATSAPP_NOTIFIER } from '../whatsapp/whatsapp-notification-sender';
import { IDENTITY_ACCOUNTS } from '../identity/staff-accounts/identity-accounts';
import { TERMINAL_IDENTITY } from '../identity/staff-accounts/terminal-identity';
import { WorkerRegistry } from './worker';

function optional(app: INestApplicationContext, token: symbol): object | null {
  try {
    return app.get<object>(token, { strict: false });
  } catch {
    return null;
  }
}

/** Refuse de poursuivre si le processus porte un faux en production. Aucun réglage ne désactive ce contrôle. */
export function assertProcessIsSafe(app: INestApplicationContext): AppConfig {
  const config = app.get<AppConfig>(APP_CONFIG, { strict: false });
  assertNoFakeInProduction(config.production, {
    'le service de clés': optional(app, KMS_PROVIDER),
    'le signataire de snapshots': optional(app, SIGN_PORT),
    'l’identité du terminal': optional(app, DEVICE_IDENTITY),
    'l’identité du festivalier': optional(app, CUSTOMER_IDENTITY),
    'l’envoi des codes par WhatsApp': optional(app, OTP_WHATSAPP_PROVIDER),
    'l’envoi des codes par SMS (principal)': optional(app, OTP_SMS_PRIMARY_PROVIDER),
    'l’envoi des codes par SMS (repli)': optional(app, OTP_SMS_FALLBACK_PROVIDER),
    'l’autorité des terminaux': optional(app, DEVICE_CA),
    'l’autorité des passerelles': optional(app, EDGE_CA),
    'le signataire des jetons d’appareil': optional(app, TOKEN_SIGNER),
    'le vérificateur d’attestation': optional(app, ATTESTATION_VERIFIER),
    'l’accès central des lots de passerelle': optional(app, EDGE_SYNC_CENTRAL),
    'la preuve de passage des lots de passerelle': optional(app, TAP_PROOF_VERIFIER),
    'les adaptateurs PSP': optional(app, PSP_ADAPTERS),
    'le coffre des secrets PSP': optional(app, PSP_SECRET_STORE),
    'le processeur d’opérations hors ligne': optional(app, OFFLINE_OPERATION_PROCESSOR),
    'la copie externe des scellements': optional(app, SEAL_COPY),
    // ADR-417 : un seul des deux existe dans un processus.
    'le stockage des photos (écriture et lecture)': optional(app, PHOTO_ACCESS),
    'le stockage des photos (effacement)': optional(app, PHOTO_ERASER),
    'l’envoi des e-mails d’essai': optional(app, MAIL_SENDER),
    // Mission 14m, WP07 (règle 2) : SMS du prestataire et horloge des rappels (faux d'essai).
    'l’envoi des SMS du prestataire': optional(app, SMS_SENDER),
    // Mission AL, WP13 : compte SMS de la plateforme.
    'l’envoi des SMS de la plateforme': optional(app, PLATFORM_SMS_SENDER),
    'l’horloge des rappels': optional(app, REMINDER_CLOCK),
    // Mission W : canal WhatsApp des notifications (le code festivalier est déjà couvert plus haut).
    'l’envoi des notifications par WhatsApp': optional(app, WHATSAPP_NOTIFIER),
    // Mission RE (ADR-476) : alertes sur le téléphone du festivalier.
    'l’envoi des alertes du téléphone': optional(app, PUSH_SENDER),
    // ADR-346 : création des comptes du personnel sur le serveur d'identité.
    'la création des comptes du personnel': optional(app, IDENTITY_ACCOUNTS),
    // Mission E : PIN du personnel de terrain (royaume `cashless-terminal`).
    'l’identité du terminal du personnel': optional(app, TERMINAL_IDENTITY),
  });
  return config;
}

/** Au plus une ligne par minute pour un code d'alarme qui dure (la boucle repasse toutes les 5 secondes). */
export const ALARM_LOG_REPEAT_MS = 60_000;

/**
 * Journal du code d'alarme des travailleurs (mission 9b, WP12 ; research R-12) : tout code non nul est écrit
 * (`WORKER_ALARM`) à chaque changement de code, puis au plus une fois par minute tant qu'il dure ; le retour à 0 est
 * écrit une fois (`cleared`) : un code qui disparaît ne reste pas affiché comme actif. Rend vrai si une ligne a été écrite.
 */
export class AlarmLog {
  private last = 0;
  private lastWrittenAt = 0;

  constructor(private readonly write: (line: string) => void = (line) => console.error(line)) {}

  observe(code: number, now: number = Date.now()): boolean {
    if (code === 0) {
      if (this.last === 0) return false;
      this.write(JSON.stringify({ event: 'WORKER_ALARM', code: 0, cleared: this.last }));
      this.last = 0;
      return true;
    }
    if (code === this.last && now - this.lastWrittenAt < ALARM_LOG_REPEAT_MS) return false;
    this.write(JSON.stringify({ level: 'ALERT', event: 'WORKER_ALARM', code }));
    this.last = code;
    this.lastWrittenAt = now;
    return true;
  }
}

/**
 * Source de l'adresse du client (`req.ip`, OP-N53) : `trust proxy` borné au nombre de répartiteurs de confiance du
 * déploiement. 0 : adresse de la connexion, `X-Forwarded-For` ignoré. n : l'adresse lue à n sauts depuis la droite
 * de `X-Forwarded-For` ; ce qu'un client ajoute plus à gauche n'est jamais lu.
 */
export function applyTrustProxy(app: INestApplication, hops: number): void {
  const express = app.getHttpAdapter().getInstance() as { set(name: string, value: unknown): void };
  express.set('trust proxy', hops === 0 ? false : hops);
}

/** Délais du serveur HTTP (charte NODE-3) : choisis ici, jamais hérités de la version de Node. */
export function applyHttpTimeouts(app: INestApplication, timeouts: HttpTimeouts): void {
  const server = app.getHttpServer() as Server;
  server.keepAliveTimeout = timeouts.keepAliveMs;
  server.headersTimeout = timeouts.headersMs;
  server.requestTimeout = timeouts.requestMs;
}

/** Options HTTPS de Nest, plus `minVersion` (Nest passe l'objet entier à `https.createServer`). */
export type TlsServerOptions = NonNullable<NestApplicationOptions['httpsOptions']> &
  Pick<ServerOptions, 'minVersion'>;

/**
 * Options du serveur HTTPS (research R-03), ou `undefined` sans certificat configuré (hors production seulement : la
 * configuration l'exige en production). Le certificat client est DEMANDÉ, pas imposé (`rejectUnauthorized: false`) :
 * les personnes et la route d'enrôlement n'en ont pas ; la garde des terminaux exige `socket.authorized` et
 * l'empreinte du terminal, route par route. Seule autorité cliente : celle des terminaux (`ca`), jamais les
 * autorités publiques. TLS 1.3 minimum : aucune renégociation.
 */
export function tlsServerOptions(
  config: Pick<AppConfig, 'tlsCertFile' | 'tlsKeyFile' | 'deviceCaCertFile'> &
    Partial<Pick<AppConfig, 'deviceCaActiveCertSha256'>> & {
      externalModes?: Partial<AppConfig['externalModes']>;
    },
): TlsServerOptions | undefined {
  if (config.tlsCertFile === null || config.tlsKeyFile === null) return undefined;
  if (config.deviceCaCertFile === null)
    throw new Error('DEVICE_CA_CERT_FILE manquant : autorité des terminaux exigée avec TLS');
  // Mode `real` : le faisceau est validé, puis TOUTES les autorités (active et retirées) font confiance au TLS
  // mutuel : les terminaux déjà enrôlés sous une retirée ne sont pas coupés (SC-003).
  let ca: string | Buffer;
  if (config.externalModes?.deviceKeys === 'real') {
    if (config.deviceCaActiveCertSha256 == null)
      throw new Error('DEVICE_CA_ACTIVE_CERT_SHA256 manquant : exigé en mode real avec TLS');
    ca = readAuthorityBundle(config.deviceCaCertFile, config.deviceCaActiveCertSha256)
      .map((authority) => authority.pem)
      .join('\n');
  } else ca = readFileSync(config.deviceCaCertFile);
  return {
    key: readFileSync(config.tlsKeyFile),
    cert: readFileSync(config.tlsCertFile),
    ca,
    requestCert: true,
    rejectUnauthorized: false,
    minVersion: 'TLSv1.3',
  };
}

/**
 * Options du serveur HTTPS du processus `edge` (WP10, research R-04.3) : SECONDE autorité sur son propre écouteur.
 * `ca` = `EDGE_CA_CERT_FILE` seule (jamais celle des terminaux : un certificat de terminal est un certificat
 * inconnu ici), certificat client demandé et non imposé (`rejectUnauthorized: false`, la garde `edgeMtls` décide),
 * TLS 1.3 minimum. En production, certificat, clé et autorité sont obligatoires ; hors production, sans
 * certificat, l'écoute est en clair (essais de démarrage seulement : aucune passerelle ne s'y authentifie).
 */
export function edgeTlsServerOptions(
  config: Pick<AppConfig, 'production' | 'edgeTlsCertFile' | 'edgeTlsKeyFile' | 'edgeCaCertFile'>,
): TlsServerOptions | undefined {
  if (config.production) {
    if (config.edgeTlsCertFile === null)
      throw new Error(
        'EDGE_TLS_CERT_FILE manquant : certificat du processus edge obligatoire en production',
      );
    if (config.edgeTlsKeyFile === null)
      throw new Error(
        'EDGE_TLS_KEY_FILE manquant : clé du processus edge obligatoire en production',
      );
    if (config.edgeCaCertFile === null)
      throw new Error(
        'EDGE_CA_CERT_FILE manquant : autorité des passerelles obligatoire en production',
      );
  }
  if (config.edgeTlsCertFile === null || config.edgeTlsKeyFile === null) return undefined;
  if (config.edgeCaCertFile === null)
    throw new Error('EDGE_CA_CERT_FILE manquant : autorité des passerelles exigée avec TLS');
  return {
    key: readFileSync(config.edgeTlsKeyFile),
    cert: readFileSync(config.edgeTlsCertFile),
    ca: readFileSync(config.edgeCaCertFile),
    requestCert: true,
    rejectUnauthorized: false,
    minVersion: 'TLSv1.3',
  };
}

function pollSeconds(variable = 'TAG_JOB_POLL_SECONDS', fallback = 5): number {
  const raw = process.env[variable];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 3600)
    throw new Error(`${variable} : entier de 0 à 3600 attendu (reçu « ${raw} »)`);
  return parsed;
}

/**
 * Processus HTTP : écoute sur `port` (HTTPS dès qu'un certificat est configuré, toujours en production), et fait
 * tourner ses travailleurs à intervalle (0 = jamais). `rawBody` garde le corps brut pour `Content-Digest` (R-04) ; le
 * corps JSON reste analysé comme avant.
 */
export async function serve(
  rootModule: Type<unknown>,
  port: number,
  options: { apiDocs?: boolean; listener?: 'edge'; host?: string } = {},
): Promise<void> {
  // Même environnement que la configuration injectée (APP_CONFIG) : il faut le certificat avant de créer le serveur.
  const transport = loadConfig();
  // Passerelle reportée en V2 (ADR-304) : refus du processus `edge` en production, avant tout le
  // reste (aucune
  // connexion, aucun port). Aucun réglage ne le lève.
  if (options.listener === 'edge') assertEdgeProcessAllowed(transport.production);
  const cors = corsAllowAll();
  // Écouteur `edge` : sa propre autorité et ses propres fichiers ; l'écouteur public reste inchangé.
  const httpsOptions =
    options.listener === 'edge' ? edgeTlsServerOptions(transport) : tlsServerOptions(transport);
  assertSafeTransport({
    production: transport.production,
    tls: httpsOptions !== undefined,
    trustProxyHops: transport.trustProxyHops,
  });
  // `abortOnError: false` : sinon Nest arrête le processus sur tout `app.get` sans réponse, avant le `catch` de
  // `optional`. Un échec de création reste fatal : le point d'entrée n'attrape pas la promesse rejetée.
  const app = await NestFactory.create(rootModule, {
    abortOnError: false,
    bufferLogs: true,
    rawBody: true,
    ...(httpsOptions ? { httpsOptions } : {}),
  });
  const config = assertProcessIsSafe(app);
  // Hors production : `edge` ne démarre que si un interrupteur de test est ouvert (ADR-308), avant
  // `app.listen`.
  if (options.listener === 'edge') {
    try {
      await assertEdgeSwitchOpen(transport.edgeDatabaseUrl);
    } catch (error) {
      await app.close().catch(() => undefined);
      throw error;
    }
  }
  applyTrustProxy(app, config.trustProxyHops);
  applyHttpTimeouts(app, config.http);
  // Avant toute route, documentation comprise. Sans cookie : l'authentification passe par des en-têtes.
  if (cors) app.enableCors({ origin: '*', exposedHeaders: '*' });
  // `POST /offline-batches` lit son corps lui-même (1 Mio), avant l'analyseur global qui reste à 100 ko (WP18).
  applyBatchBody(app);
  // `POST /topups/desk` (photo du reçu, 3 Mio) : même principe (mission RS, WP08).
  applyDeskTopupBody(app);
  // Mission K (WP06) : `PUT …/profile/photo` (3 Mio), avant l'analyseur global.
  applyProfilePhotoBody(app);
  // Mission AL (WP14) : notifications de PSP, lecture brute bornée à 100 Kio (ADR-435).
  applyWebhookBody(app);
  // `POST /edge/sync-batches` : même principe, 1 Mio, écouteur `edge` seulement (WP13, OP-N95).
  if (options.listener === 'edge') applyEdgeSyncBody(app);
  // Documentation interactive : API publique seulement, jamais en production (décidé au démarrage, routes non montées).
  if (options.apiDocs) mountApiDocs(app, config);
  app.setGlobalPrefix(API_PREFIX);
  app.enableShutdownHooks();
  // `host` : adresse d'écoute (`vendor-pin` : locale par défaut) ; absent : toutes les interfaces.
  if (options.host) await app.listen(port, options.host);
  else await app.listen(port);
  const interval = pollSeconds();
  const workers = optional(app, WorkerRegistry as unknown as symbol) as WorkerRegistry | null;
  if (interval > 0 && workers && workers.names().length > 0) {
    let running = false;
    const alarms = new AlarmLog();
    const timer = setInterval(() => {
      if (running) return;
      running = true;
      workers
        .drain()
        .then(() => {
          alarms.observe(workers.alarm());
        })
        .catch((error: unknown) =>
          console.error('[travaux]', error instanceof Error ? error.message : error),
        )
        .finally(() => {
          running = false;
        });
    }, interval * 1000);
    timer.unref();
  }
}

/**
 * Processus sans route : `--list` décrit ce qui attend, `--once` traite tout ce qui attend puis s'arrête, sans option
 * il repasse à intervalle (`options.pollSeconds`, sinon `TAG_JOB_POLL_SECONDS`, 5 s : les processus de snapshots
 * demandent 1 s). Rend le code de sortie (0 : rien à signaler).
 */
export async function runWorkers(
  rootModule: Type<unknown>,
  argv: string[],
  options: { pollSeconds?: number } = {},
): Promise<number> {
  const app = await NestFactory.createApplicationContext(rootModule, {
    abortOnError: false,
    bufferLogs: true,
  });
  try {
    assertProcessIsSafe(app);
    const workers = app.get(WorkerRegistry, { strict: false });
    if (argv.includes('--list')) {
      for (const line of await workers.describe()) console.log(line);
      return 0;
    }
    if (argv.includes('--once')) {
      console.log(`[travaux] ${await workers.drain()} unité(s) traitée(s)`);
      // Code d'alerte d'un travailleur (contrôle quotidien : 2 écart, 3 panne du service de clés) :
      // l'ordonnanceur alerte sur tout code non nul.
      return workers.alarm();
    }
    const interval = options.pollSeconds ?? (pollSeconds() || 5);
    app.enableShutdownHooks();
    const alarms = new AlarmLog();
    for (;;) {
      await workers.drain();
      alarms.observe(workers.alarm());
      await new Promise((resolve) => setTimeout(resolve, interval * 1000));
    }
  } finally {
    await app.close();
  }
}
