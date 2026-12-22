// Photo du reçu d'un achat « Autre » (mission RS, WP07 ; FR-109, NFR-003, C-004, ADR-352) : rangée
// chiffrée dans la transaction de l'achat, lue par ORGANIZER_ADMIN et OPERATOR_ADMIN de
// l'événement seulement. La base ne contrôle pas le rôle du lecteur : c'est ici. Chaque lecture
// est auditée AVANT que la photo soit ouverte, dans la même transaction.
import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import type { Role } from '../identity/principal';
import { exercisedRole, resolveChain } from '../identity/scope-resolver';
import { notFound } from '../organization/platform/platform.dto';
import type { TenantActor } from '../organization/tenant/tenant-access';
import { checkReceipt, type ReceiptMediaType } from './receipt-format';
import { ReceiptVault } from './receipt-vault';

/** Rôles de lecture (contrat `getOtherPaymentReceipt`). */
export const RECEIPT_READERS = [
  'ORGANIZER_ADMIN',
  'OPERATOR_ADMIN',
] as const satisfies readonly Role[];

@Injectable()
export class ReceiptsService {
  constructor(
    private readonly vault: ReceiptVault,
    private readonly audit: AuditService,
  ) {}

  /**
   * Contrôle, chiffre et range la photo, dans la transaction cloisonnée `tx` qui écrit l'achat
   * (CL094 à la validation sinon). Photo refusée : `ReceiptRejectedError`, rien n'est écrit.
   */
  async store(
    tx: TxClient,
    otherPaymentId: string,
    operatorId: string,
    base64: string,
  ): Promise<void> {
    const photo = checkReceipt(base64);
    const sealed = this.vault.sealReceipt(photo.bytes, { operatorId, otherPaymentId });
    await tx.query('SELECT store_receipt_photo($1, $2, $3, $4, $5, $6)', [
      otherPaymentId,
      sealed.ciphertext,
      sealed.kid,
      photo.mediaType,
      photo.bytes.length,
      photo.sha256,
    ]);
  }

  /**
   * Achat inconnu ou d'un autre prestataire : 404 ; rôle non tenu sur l'événement de l'achat : 403,
   * avant de savoir si une photo existe ; sans photo : 404 ; photo effacée : 410.
   */
  async read(
    client: TxClient,
    actor: TenantActor,
    otherPaymentId: string,
  ): Promise<{ bytes: Buffer; mediaType: ReceiptMediaType }> {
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
      ciphertext: Buffer | null;
      kid: string;
      media_type: ReceiptMediaType;
      purged_at: Date | null;
    }>('SELECT ciphertext, kid, media_type, purged_at FROM read_receipt_photo($1)', [
      otherPaymentId,
    ]);
    const photo = rows[0];
    if (!photo) throw notFound();
    if (photo.purged_at || !photo.ciphertext)
      throw new ProblemException('NOT_FOUND', { status: 410 });
    await this.audit.record(client, {
      ...actor.audit,
      actorRole: role,
      operatorId: actor.operatorId,
      action: 'RECEIPT_VIEWED',
      objectType: 'other_payment',
      objectId: otherPaymentId,
      after: { kid: photo.kid },
    });
    const bytes = this.vault.openReceipt(photo.ciphertext, photo.kid, {
      operatorId: actor.operatorId,
      otherPaymentId,
    });
    return { bytes, mediaType: photo.media_type };
  }
}
