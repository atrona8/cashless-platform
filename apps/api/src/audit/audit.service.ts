// Journal d'audit (SPECIFICATION §13.3, FR-008) : une ligne par action d'administration, écrite avec le client de
// la transaction de l'action (jamais une transaction séparée) — si l'action est annulée, sa ligne l'est aussi.
// Le chaînage (seq, prev_hash, row_hash, occurred_at) est posé par la base (migration 0004).
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../db/tenant-tx';

/** Actions auditées ; les missions suivantes étendent cette union. */
export type AuditAction =
  | 'USER_CREATED'
  | 'USER_DISABLED'
  | 'USER_INVITATION_SENT'
  | 'ROLE_GRANTED'
  | 'ROLE_REVOKED'
  | 'PLATFORM_ADMIN_CREATED'
  | 'APPROVAL_REQUESTED'
  | 'APPROVAL_EXECUTED'
  | 'APPROVAL_FAILED'
  | 'APPROVAL_REJECTED'
  | 'APPROVAL_TOKEN_USED'
  // Mission configuration-parties-evenements
  | 'CONFIG_VERSION_CREATED'
  | 'JURISDICTION_PROFILE_CREATED'
  | 'OPERATOR_CREATED'
  | 'OPERATOR_UPDATED'
  | 'ORGANIZER_CREATED'
  | 'ORGANIZER_UPDATED'
  | 'MERCHANT_CREATED'
  | 'MERCHANT_UPDATED'
  | 'CONTRACT_CREATED'
  | 'FEE_RULE_CREATED'
  | 'FEE_RULE_REPLACED'
  | 'EVENT_CREATED'
  | 'EVENT_UPDATED'
  | 'EVENT_STATUS_CHANGED'
  | 'PARTICIPATION_CREATED'
  | 'PARTICIPATION_UPDATED'
  | 'POINT_OF_SALE_CREATED'
  | 'POINT_OF_SALE_RENAMED'
  // Mission bracelets-nfc
  | 'TAG_KEY_CREATED'
  | 'TAG_KEY_KMS_DISABLED'
  | 'TAG_KEY_KMS_DELETION_SCHEDULED'
  | 'TAG_KEY_KMS_DELETION_DEFERRED'
  | 'TAG_DEK_ROTATED'
  | 'TAG_DEK_REENCRYPTED'
  | 'TAG_KEY_RETIRED'
  | 'TAG_KEY_JOB_REFUSED'
  | 'MEDIA_BATCH_CREATED'
  | 'MEDIA_BATCH_UPDATED'
  | 'MEDIA_BATCH_STATUS_CHANGED'
  | 'MEDIA_BATCH_CLOSURE'
  | 'MEDIA_BATCH_PRELOAD_CAUGHT_UP'
  | 'CLAIM_CODES_ISSUED'
  | 'CLAIM_CODES_ASSOCIATED'
  | 'MEDIA_PERSONALIZED'
  | 'CLAIM_CODE_ASSOCIATED'
  | 'CLAIM_CODE_ASSOCIATION_REFUSED'
  | 'MEDIA_BLACKLISTED'
  | 'MEDIA_REINSTATED'
  | 'MEDIA_PASSWORD_MISMATCH'
  | 'MEDIA_ACTIVATED'
  | 'MEDIA_DEPOSIT_TAKEN'
  | 'MEDIA_DEPOSIT_REFUNDED'
  | 'MEDIA_RELEASED'
  | 'MEDIA_REASSIGNED'
  | 'MEDIA_REPLACED'
  | 'MEDIA_REPORTED_LOST'
  | 'MEDIA_RECOVERED'
  | 'MEDIA_CLAIMED'
  | 'MEDIA_CLAIM_PENDING'
  | 'MEDIA_CLAIM_BLOCKED'
  | 'MEDIA_CLAIM_CONFIRMED'
  | 'MEDIA_SELF_ACTIVATED'
  // Mission identite-enrolement-terminaux (lot WP14)
  | 'DEVICE_ENROLLMENT_CODE_CREATED'
  | 'DEVICE_ENROLLED'
  | 'DEVICE_ENROLLMENT_REFUSED'
  // Lot WP15 : réutilisation d'un jeton de rafraîchissement (famille révoquée)
  | 'DEVICE_TOKEN_REUSE'
  // Mission identite-enrolement-terminaux, lot WP16 : transitions de statut d'un terminal
  | 'DEVICE_SUSPENDED'
  | 'DEVICE_REACTIVATED'
  | 'DEVICE_REVOKED'
  // Mission 5b (lot WP09) : vendeurs et sessions de vendeur
  | 'VENDOR_CREATED'
  | 'VENDOR_PIN_CHANGED'
  | 'VENDOR_DISABLED'
  | 'VENDOR_REACTIVATED'
  | 'VENDOR_PIN_FAILED'
  | 'VENDOR_LOCKED'
  | 'VENDOR_SESSION_OPENED'
  | 'VENDOR_SESSION_CLOSED'
  // Mission terminaux-paiement-en-ligne, lot WP10 : catalogue d'un point de vente
  | 'CATALOG_CATEGORY_CREATED'
  | 'CATALOG_CATEGORY_UPDATED'
  | 'CATALOG_ITEM_CREATED'
  | 'CATALOG_ITEM_UPDATED'
  | 'CATALOG_POLICY_SET'
  // Mission 6, lot WP10 : configurations PSP et choix par événement
  | 'PSP_CONFIGURATION_CREATED'
  // ADR-348 : dépôt d'un secret PSP depuis le back-office (référence seule dans l'audit).
  | 'PSP_SECRET_STORED'
  | 'PSP_CONFIGURATION_STATUS_CHANGED'
  | 'EVENT_PSP_SELECTION_CHANGED'
  // Mission 6 (lot WP08) : sessions de caisse et dépôt en banque
  | 'CASH_SESSION_OPENED'
  | 'CASH_SESSION_COUNTED'
  | 'CASH_SESSION_CLOSED'
  | 'CASH_DEPOSIT_REQUESTED'
  | 'CASH_TOPUP'
  // Mission RE (WP04) : correction, annulation et refus (ADR-475, FR-017)
  | 'CASH_TOPUP_CORRECTED'
  | 'CASH_TOPUP_CANCELLED'
  | 'CASH_TOPUP_CORRECTION_REFUSED'
  // Mission PE (WP04) : demande de perte « Autre » ou d'annulation refusée (ADR-477)
  | 'OTHER_PAYMENT_LOSS_REFUSED'
  // Mission MU (WP10) : demande d'enregistrement d'un virement PSP vers la banque
  | 'PSP_SETTLEMENT_REQUESTED'
  // Mission 6 (lot WP11) : recharges PSP
  | 'PSP_TOPUP_REQUESTED'
  | 'PSP_TOPUP_CANCELLED'
  | 'PSP_TOPUP_CREDITED'
  | 'PSP_TOPUP_NOT_CREDITED'
  // Mission 6 (lot WP13) : contestations et déblocage (types de remboursement et de réclamation tardive retirés, ADR-302)
  | 'CHARGEBACK_RECORDED'
  | 'WALLET_UNBLOCK_REQUESTED'
  | 'WALLET_UNBLOCKED'
  // Mission 7 (lot WP09) : rotation de la clé de signature des snapshots
  | 'SNAPSHOT_SIGNING_KEY_ROTATED'
  | 'SNAPSHOT_SIGNING_KEY_CREATED'
  // Mission hors-ligne-snapshots-lots (lot WP14) : politique hors ligne
  | 'OFFLINE_POLICY_SET'
  | 'OFFLINE_POLICY_CLEARED'
  // Mission 7 (lot WP18) : réception des lots hors ligne
  | 'OFFLINE_BATCH_RECEIVED'
  | 'OFFLINE_BATCH_REFUSED'
  // Mission 7 (lot WP20) : levée de trou et import du journal
  | 'SEQ_GAP_WAIVE_REQUESTED'
  | 'SEQ_GAP_WAIVED'
  | 'DEVICE_JOURNAL_IMPORT_REQUESTED'
  | 'DEVICE_JOURNAL_IMPORTED'
  | 'DEVICE_JOURNAL_IMPORT_CANCELLED'
  // Mission passerelle-locale (lot WP13) : alertes et ordres locaux versés par les lots de passerelle
  | 'EDGE_CHAIN_BROKEN'
  | 'EDGE_BATCH_SIGNATURE_INVALID'
  | 'EDGE_LOCAL_ORDER_RECORDED'
  // Mission passerelle-locale (lot WP11) : bascule de l'autorité de débit demandée par une personne
  | 'EDGE_AUTHORITY_GRANTED'
  | 'EDGE_AUTHORITY_RELEASE_REQUESTED'
  | 'EDGE_AUTHORITY_ABANDONED'
  | 'EDGE_AUTHORITY_FORCED'
  // Mission versements-rapprochements-cloture (lot WP07)
  | 'CLOSING_STEP_EXECUTED'
  // Mission 9b (lot WP08) : lots de versements (jamais d'IBAN ni de numéro)
  | 'PAYOUT_BATCH_REQUESTED'
  | 'PAYOUT_BATCH_EXECUTED'
  | 'PAYOUT_BATCH_CLOSED'
  | 'PAYOUT_BATCH_EXPORTED'
  | 'PAYOUT_CONFIRMED'
  | 'PAYOUT_FAILED'
  | 'PAYOUT_CONFIRM_REPLAYED'
  | 'PAYOUT_VALIDATED'
  | 'PAYOUT_VIEWED'
  | 'PAYOUT_BLOCKED'
  | 'PAYOUT_UNBLOCKED'
  | 'PAYOUT_RESULT_ENTERED'
  // Mission 9b (lot WP09) : import d'un relevé et rapprochement manuel d'une ligne
  | 'STATEMENT_IMPORTED'
  | 'STATEMENT_LINE_MATCHED'
  // Mission 9b (lot WP13) : relevés exportés, correspondance comptable et export comptable (jamais de montant)
  | 'PARTY_STATEMENT_EXPORTED'
  | 'ACCOUNT_MAPPING_VERSION_CREATED'
  | 'ACCOUNTING_EXPORTED'
  // Mission 10a, WP05 : identification au guichet et sa révocation (WP06)
  | 'KYC_VERIFIED'
  | 'KYC_REVOKED'
  // Mission routes-backoffice (11b)
  | 'ANOMALY_CLASSIFIED'
  | 'PHONE_MODEL_UPSERTED'
  | 'PHONE_MODEL_DELETED'
  // Mission 14f (WP04) : compte d'envoi des e-mails (jamais la valeur du mot de passe)
  | 'OPERATOR_EMAIL_SETTINGS_UPDATED'
  // Mission 14f (WP05) : e-mail d'essai (résultat et code d'échec seulement)
  | 'OPERATOR_TEST_EMAIL_SENT'
  | 'STAFF_CUSTOMER_SEARCH'
  | 'STAFF_CUSTOMER_SEARCH_RATE_LIMITED'
  // Mission 14i : appels des stands (la création est tracée par la ligne elle-même), redevance, jours fermés
  | 'STAND_CALL_TAKEN'
  | 'STAND_CALL_CLOSED'
  | 'STAND_CALL_CANCELLED'
  | 'ROYALTY_LINE_VALIDATED'
  | 'ROYALTY_LINE_BLOCKED'
  | 'ROYALTY_LINE_UNBLOCKED'
  | 'ROYALTY_LINE_CONTESTED'
  | 'ROYALTY_PAYMENT_CONFIRMED'
  | 'ROYALTY_CONTEST_DELAY_SET'
  | 'CLOSED_DAY_ADDED'
  | 'CLOSED_DAY_REMOVED'
  // Mission 14m (back-office, écrans restants)
  | 'SALE_REVERSAL_REQUESTED'
  | 'SALE_REVERSAL_VALIDATED'
  | 'SALE_REVERSAL_REFUSED'
  | 'OPERATOR_SMS_ACCOUNT_UPDATED'
  | 'OPERATOR_SMS_ACCOUNT_ACTIVATED'
  | 'OPERATOR_SMS_ACCOUNT_DEACTIVATED'
  | 'OPERATOR_SMS_TEST_SENT'
  // Mission AL (lot WP13) : autorisation des comptes SMS des prestataires (ADR-434)
  | 'PLATFORM_SMS_POLICY_CHANGED'
  | 'AUDIT_READ_BY_PLATFORM'
  | 'CASHIER_ACCESS_CODE_ISSUED'
  // Mission K (WP08) : lecture nominative d'un profil ou de sa photo par un tiers (identifiants seuls)
  | 'PROFILE_VIEWED'
  | 'PROFILE_PHOTO_VIEWED'
  // Mission RS (WP07) : lecture de la photo d'un reçu « Autre » (identifiants et `kid` seuls).
  | 'RECEIPT_VIEWED'
  // Mission E (personnel et droits) : jamais de code, de PIN ni de jeton (le type d'objet seul).
  | 'USER_ENABLED'
  // Mission AU (WP03) : réactivation rattrapée sur le serveur d'identité (aucune donnée personnelle).
  | 'USER_KC_SYNC_RECOVERED'
  | 'CASHIER_ACTIVATED'
  | 'CASHIER_CODE_FAILED'
  | 'STAFF_SESSION_OPENED'
  | 'STAFF_PIN_FAILED'
  | 'STAFF_LOCKED'
  | 'CASHIER_UNLOCKED'
  | 'VENDOR_ACTIVATED'
  | 'VENDOR_PIN_CHANGED'
  | 'VENDOR_UNLOCKED'
  // Mission AL (WP10) : points de vente d'un vendeur (identifiants seuls).
  | 'VENDOR_POS_ACCESS_CHANGED'
  | 'APPROVAL_TOKEN_ISSUED';

/** Qui agit, avec quel rôle, d'où, pour quelle requête (voir `auditContext`). */
export interface AuditContext {
  actorId: string | null;
  actorRole: string | null;
  origin: string | null;
  requestId: string | null;
}

export interface AuditEntry extends AuditContext {
  /** Chaîne du prestataire (celui de la transaction) ; NULL = chaîne de la plateforme. */
  operatorId: string | null;
  action: AuditAction;
  objectType?: string;
  objectId?: string;
  before?: unknown;
  after?: unknown;
  approverId?: string | null;
}

/** JSON des états avant/après : les bigint (montants) passent en texte, jamais par un flottant. */
export function auditJson(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  return JSON.stringify(value, (_key, item: unknown) =>
    typeof item === 'bigint' ? item.toString() : item,
  );
}

@Injectable()
export class AuditService {
  async record(client: TxClient, entry: AuditEntry): Promise<void> {
    await client.query(
      `INSERT INTO audit_log (operator_id, actor_id, actor_role, action, object_type, object_id, before, after,
                              approver_id, origin, request_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10, $11)`,
      [
        entry.operatorId,
        entry.actorId,
        entry.actorRole,
        entry.action,
        entry.objectType ?? null,
        entry.objectId ?? null,
        auditJson(entry.before),
        auditJson(entry.after),
        entry.approverId ?? null,
        entry.origin,
        entry.requestId || null,
      ],
    );
  }
}
