// Photo du reçu d'un achat « Autre » (mission RS, WP07 ; FR-109, NFR-003, C-004, ADR-352, ADR-417).
// Elle est chiffrée par l'API et rangée hors de la base, dans le stockage des photos. Écriture en
// deux temps : `prepare` (envoi déclaré et validé, puis objet envoyé) AVANT la transaction de
// l'achat, `attach` dedans : aucun appel réseau sous verrou, et un objet jamais rattaché est connu,
// donc effacé. Lecture par ORGANIZER_ADMIN et OPERATOR_ADMIN de l'événement seulement : la base ne
// contrôle pas le rôle du lecteur, c'est ici ; la ligne d'audit est validée AVANT que l'objet soit
// lu.
import { createHash, randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { TenantTx, type TxClient } from '../db/tenant-tx';
import { inTransaction } from '../db/tx-scope';
import { ProblemException } from '../errors/problem';
import type { Role } from '../identity/principal';
import { exercisedRole, resolveChain } from '../identity/scope-resolver';
import { notFound } from '../organization/platform/platform.dto';
import type { TenantActor } from '../organization/tenant/tenant-access';
import { PHOTO_ACCESS } from '../security/port-tokens';
import { PhotoStoreError, type PhotoAccess } from './photo-store';
import { checkReceipt, type ReceiptMediaType } from './receipt-format';
import { ReceiptVault } from './receipt-vault';

/** Rôles de lecture (contrat `getOtherPaymentReceipt`). */
export const RECEIPT_READERS = [
  'ORGANIZER_ADMIN',
  'OPERATOR_ADMIN',
] as const satisfies readonly Role[];

/**
 * Le stockage ne rend pas la photo attendue ou ne répond pas. Message fixe : ni clé d'objet, ni
 * cause d'origine. `UNAVAILABLE` est traduit en 503 par les deux routes (ADR-417).
 */
export class ReceiptStorageError extends Error {
  constructor(readonly reason: 'UNAVAILABLE' | 'MISSING' | 'ALTERED') {
    super(`RECEIPT_STORAGE_${reason}`);
    this.name = 'ReceiptStorageError';
  }
}

/** Photo envoyée, à rattacher à l'achat dont l'identifiant est lié au chiffré. */
export interface PreparedReceipt {
  readonly otherPaymentId: string;
  readonly objectKey: string;
  readonly cipherSha256: string;
  readonly kid: string;
  readonly mediaType: ReceiptMediaType;
  readonly size: number;
  readonly sha256: string;
}

const sha256 = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

@Injectable()
export class ReceiptsService {
  constructor(
    private readonly vault: ReceiptVault,
    private readonly audit: AuditService,
    private readonly tx: TenantTx,
    @Inject(PHOTO_ACCESS) private readonly photos: PhotoAccess,
  ) {}

  /**
   * Contrôle, chiffre, déclare l'envoi (transaction validée), envoie. À appeler HORS de toute
   * transaction ; `otherPaymentId` est l'identifiant que l'achat recevra. Photo refusée :
   * `ReceiptRejectedError`, rien n'est écrit. Stockage en panne : `ReceiptStorageError`, l'achat ne
   * doit pas être écrit.
   */
  async prepare(
    operatorId: string,
    otherPaymentId: string,
    base64: string,
  ): Promise<PreparedReceipt> {
    // Sinon l'envoi serait déclaré sans être validé, et l'objet envoyé sous verrou.
    if (inTransaction()) throw new Error('RECEIPT_PREPARE_IN_TRANSACTION');
    const photo = checkReceipt(base64);
    const sealed = this.vault.sealReceipt(photo.bytes, { operatorId, otherPaymentId });
    const objectKey = `receipts/${randomUUID()}`;
    await this.tx.run(operatorId, (client) =>
      client.query('SELECT begin_receipt_upload($1)', [objectKey]),
    );
    try {
      await this.photos.put(objectKey, sealed.ciphertext);
    } catch {
      throw new ReceiptStorageError('UNAVAILABLE');
    }
    return {
      otherPaymentId,
      objectKey,
      cipherSha256: sha256(sealed.ciphertext),
      kid: sealed.kid,
      mediaType: photo.mediaType,
      size: photo.bytes.length,
      sha256: photo.sha256,
    };
  }

  /** Rattache la photo dans la transaction `tx` qui écrit l'achat (CL094 à sa validation sinon). */
  async attach(tx: TxClient, otherPaymentId: string, prepared: PreparedReceipt): Promise<void> {
    if (prepared.otherPaymentId !== otherPaymentId) throw new Error('RECEIPT_ATTACH_MISMATCH');
    await tx.query('SELECT store_receipt_photo($1, $2, $3, $4, $5, $6, $7)', [
      otherPaymentId,
      prepared.objectKey,
      prepared.cipherSha256,
      prepared.kid,
      prepared.mediaType,
      prepared.size,
      prepared.sha256,
    ]);
  }

  /**
   * Achat inconnu ou d'un autre prestataire : 404 ; rôle non tenu sur l'événement de l'achat : 403,
   * avant de savoir si une photo existe ; sans photo : 404 ; photo échue ou effacée : 410.
   */
  async read(
    actor: TenantActor,
    otherPaymentId: string,
  ): Promise<{ bytes: Buffer; mediaType: ReceiptMediaType }> {
    const found = await this.tx.run(actor.operatorId, (client) =>
      this.authorize(client, actor, otherPaymentId),
    );
    let object: Buffer | null;
    try {
      object = await this.photos.get(found.objectKey);
    } catch (error) {
      // Un objet plus grand que ce que l'API écrit n'est pas le nôtre.
      const tooLarge = error instanceof PhotoStoreError && error.reason === 'TooLarge';
      throw new ReceiptStorageError(tooLarge ? 'ALTERED' : 'UNAVAILABLE');
    }
    if (object === null) throw new ReceiptStorageError('MISSING');
    if (sha256(object) !== found.cipherSha256) throw new ReceiptStorageError('ALTERED');
    const bytes = this.vault.openReceipt(object, found.kid, {
      operatorId: actor.operatorId,
      otherPaymentId,
    });
    return { bytes, mediaType: found.mediaType };
  }

  /** Droit de lire et ligne d'audit, dans une même transaction. */
  private async authorize(client: TxClient, actor: TenantActor, otherPaymentId: string) {
    const purchase = await client.query<{ event_id: string }>(
      `SELECT l.scope_id AS event_id FROM other_payment o
         JOIN ledger l ON l.id = o.ledger_id AND l.scope_type = 'EVENT'
        WHERE o.id = $1`,
      [otherPaymentId],
    );
    if (!purchase.rows[0]) throw notFound();
    const chain = await resolveChain(client, { type: 'EVENT', id: purchase.rows[0].event_id });
    const role = exercisedRole(actor.principal, RECEIPT_READERS, chain);
    if (!role) throw new ProblemException('FORBIDDEN');
    const { rows } = await client.query<{
      object_key: string | null;
      cipher_sha256: string;
      kid: string;
      media_type: ReceiptMediaType;
    }>('SELECT object_key, cipher_sha256, kid, media_type FROM read_receipt_photo($1)', [
      otherPaymentId,
    ]);
    const photo = rows[0];
    if (!photo) throw notFound();
    // La base ne rend plus la clé dès l'échéance, objet encore présent ou non.
    if (photo.object_key === null) throw new ProblemException('NOT_FOUND', { status: 410 });
    await this.audit.record(client, {
      ...actor.audit,
      actorRole: role,
      operatorId: actor.operatorId,
      action: 'RECEIPT_VIEWED',
      objectType: 'other_payment',
      objectId: otherPaymentId,
      after: { kid: photo.kid },
    });
    return {
      objectKey: photo.object_key,
      cipherSha256: photo.cipher_sha256,
      kid: photo.kid,
      mediaType: photo.media_type,
    };
  }
}
