// Webhook de Meta (mission W ; décision du porteur du 10/12/2026). Deux routes publiques sans identité de personne :
//   GET  : vérification de l'abonnement (`hub.mode=subscribe`, `hub.verify_token`, réponse `hub.challenge`) ;
//   POST : notifications de statut, authentifiées par la signature du corps brut.
// Ordre du POST, sans exception : (1) taille ; (2) secret de l'app configuré (sinon 404 neutre) ; (3) signature,
// à temps constant : absente ou fausse = refus AVANT toute lecture du corps ; (4) conservation du corps brut (doublon :
// rien n'est rejoué, Meta réessaie 7 jours) ; (5) lecture du JSON et accusés. Un refus n'écrit rien en base : seul un
// journal sans corps ni en-tête (motif fermé). `delivered` et `read` alimentent la chaîne du code (`onDelivery`) ;
// `failed` est consigné par son code d'erreur seul (jamais de numéro, de texte ni d'identifiant de message).
import { Inject, Injectable, Logger } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config';
import { TenantTx } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { WhatsAppDeliveryBus } from './whatsapp-delivery-bus';
import { secretsEqual, verifyMetaSignature } from './whatsapp-signature';

/** Taille maximale du corps brut (octets), contrôlée sur `Content-Length` ET sur la longueur réelle. */
export const WHATSAPP_WEBHOOK_MAX_BODY_BYTES = 65_536;
/** Statuts lus au plus par notification (le reste est ignoré). */
export const WHATSAPP_WEBHOOK_MAX_STATUSES = 200;

const CHALLENGE = /^[A-Za-z0-9_-]{1,128}$/;

export type WhatsAppRejection =
  | 'BODY_TOO_LARGE'
  | 'NOT_CONFIGURED'
  | 'SIGNATURE_MISSING'
  | 'SIGNATURE_MALFORMED'
  | 'SIGNATURE_INVALID'
  | 'BODY_MALFORMED';

export interface WhatsAppWebhookInput {
  rawBody: Buffer | undefined;
  headers: Record<string, string | string[] | undefined>;
}

export interface WhatsAppWebhookResult {
  received: true;
  duplicate: boolean;
}

interface MetaStatus {
  id?: unknown;
  status?: unknown;
  errors?: Array<{ code?: unknown }>;
}

/** Statuts d'une notification : `entry[].changes[].value.statuts[]`. Tout ce qui n'a pas la forme attendue est ignoré. */
export function extractStatuses(payload: unknown): MetaStatus[] {
  const found: MetaStatus[] = [];
  const entries = (payload as { entry?: unknown })?.entry;
  if (!Array.isArray(entries)) return found;
  for (const entry of entries) {
    const changes = (entry as { changes?: unknown })?.changes;
    if (!Array.isArray(changes)) continue;
    for (const change of changes) {
      const statuses = (change as { value?: { statuses?: unknown } })?.value?.statuses;
      if (!Array.isArray(statuses)) continue;
      for (const status of statuses) {
        if (typeof status === 'object' && status !== null) found.push(status as MetaStatus);
        if (found.length >= WHATSAPP_WEBHOOK_MAX_STATUSES) return found;
      }
    }
  }
  return found;
}

@Injectable()
export class WhatsAppWebhookService {
  private readonly logger = new Logger('WhatsAppWebhook');

  constructor(
    private readonly tx: TenantTx,
    private readonly bus: WhatsAppDeliveryBus,
    @Inject(APP_CONFIG) private readonly config: Pick<AppConfig, 'whatsapp'>,
  ) {}

  /** GET de vérification : rend le défi à renvoyer tel quel (texte brut), ou lève un refus. */
  verify(query: Record<string, unknown>): string {
    const token = this.config.whatsapp.verifyToken;
    if (token === null) throw new ProblemException('NOT_FOUND', { status: 404 });
    const mode = query['hub.mode'];
    const given = query['hub.verify_token'];
    const challenge = query['hub.challenge'];
    // Les deux comparaisons sont toujours faites (pas de sortie anticipée sur le mode).
    const tokenOk = typeof given === 'string' && secretsEqual(given, token.reveal());
    if (mode !== 'subscribe' || !tokenOk) {
      this.reject('VERIFY_TOKEN');
      throw new ProblemException('FORBIDDEN', { status: 403 });
    }
    // Le défi est renvoyé en texte brut ; sa forme est bornée (aucun HTML, aucun saut de ligne).
    if (typeof challenge !== 'string' || !CHALLENGE.test(challenge))
      throw new ProblemException('VALIDATION_FAILED', { status: 400 });
    return challenge;
  }

  async receive(input: WhatsAppWebhookInput): Promise<WhatsAppWebhookResult> {
    const rawBody = input.rawBody ?? Buffer.alloc(0);
    const declared = Number(input.headers['content-length']);
    const size = Math.max(rawBody.length, Number.isFinite(declared) ? declared : 0);
    if (size > WHATSAPP_WEBHOOK_MAX_BODY_BYTES) return this.refuse('BODY_TOO_LARGE');
    const secret = this.config.whatsapp.appSecret;
    if (secret === null) return this.refuse('NOT_CONFIGURED');
    const verdict = verifyMetaSignature(input.headers['x-hub-signature-256'], rawBody, secret);
    if (verdict !== 'OK') return this.refuse(`SIGNATURE_${verdict}` as WhatsAppRejection);
    if (rawBody.length === 0) return this.refuse('BODY_MALFORMED');
    let payload: unknown;
    try {
      payload = JSON.parse(rawBody.toString('utf8'));
    } catch {
      return this.refuse('BODY_MALFORMED');
    }
    // Conservation AVANT traitement : un rejeu (même corps) n'est pas rejoué.
    const isNew = await this.tx.withoutTenant(async (client) => {
      const { rows } = await client.query<{ fresh: boolean }>(
        'SELECT record_whatsapp_webhook($1) AS fresh',
        [rawBody],
      );
      return rows[0]!.fresh;
    });
    if (!isNew) return { received: true, duplicate: true };
    for (const status of extractStatuses(payload)) this.apply(status);
    return { received: true, duplicate: false };
  }

  private apply(status: MetaStatus): void {
    if (
      (status.status === 'delivered' || status.status === 'read') &&
      typeof status.id === 'string'
    )
      this.bus.publish(status.id);
    else if (status.status === 'failed') {
      const code = status.errors?.[0]?.code;
      // Le code d'erreur seul : ni numéro, ni identifiant de message, ni texte de Meta.
      this.logger.warn(
        JSON.stringify({
          event: 'WHATSAPP_STATUS_FAILED',
          metaCode: typeof code === 'number' ? code : null,
        }),
      );
    }
  }

  private reject(reason: string): void {
    this.logger.warn(JSON.stringify({ event: 'WHATSAPP_WEBHOOK_REJECTED', reason }));
  }

  private refuse(reason: WhatsAppRejection): never {
    this.reject(reason);
    switch (reason) {
      case 'BODY_TOO_LARGE':
        throw new ProblemException('PAYLOAD_TOO_LARGE', { status: 413 });
      case 'NOT_CONFIGURED':
        throw new ProblemException('NOT_FOUND', { status: 404 });
      case 'BODY_MALFORMED':
        throw new ProblemException('VALIDATION_FAILED', { status: 400 });
      default:
        throw new ProblemException('WEBHOOK_SIGNATURE_INVALID', { status: 401 });
    }
  }
}
