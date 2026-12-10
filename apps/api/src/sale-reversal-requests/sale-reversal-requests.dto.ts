// Demandes d'annulation hors délai (mission 14m, lot WP03 ; SUP-08 ; contrat : SaleReversalRequestCreate,
// SaleReversalRefusal, SaleReversalRequestDeviceView, SaleReversalRequest). Corps strictes : un champ inconnu est
// refusé (422). Aucun identifiant de vendeur, de terminal, de montant ni de superviseur n'est lu dans un corps.
import { isUuid, objectBody, unprocessable } from '../organization/platform/platform.dto';

export const SALE_REVERSAL_REASONS = [
  'INPUT_ERROR',
  'CUSTOMER_CANCELLED',
  'PRODUCT_UNAVAILABLE',
  'DUPLICATE',
  'OTHER',
] as const;
export const SALE_REVERSAL_STATUSES = ['PENDING', 'VALIDATED', 'REFUSED'] as const;

export type SaleReversalReason = (typeof SALE_REVERSAL_REASONS)[number];
export type SaleReversalStatus = (typeof SALE_REVERSAL_STATUSES)[number];

export interface SaleReversalCreateInput {
  transactionId: string;
  reason: SaleReversalReason;
  note: string | null;
  /** Absent : `409 VENDOR_SESSION_INVALID` (décidé par le service). */
  vendorSessionId: string | null;
}

function onlyKeys(body: Record<string, unknown>, allowed: readonly string[]): void {
  for (const key of Object.keys(body))
    if (!allowed.includes(key)) throw unprocessable(`Champ inconnu : ${key}.`);
}

export function parseSaleReversalCreate(raw: unknown): SaleReversalCreateInput {
  const body = objectBody(raw);
  onlyKeys(body, ['transaction_id', 'reason', 'note', 'vendor_session_id']);
  const { transaction_id: tx, reason, note, vendor_session_id: session } = body;
  if (typeof tx !== 'string' || !isUuid(tx))
    throw unprocessable('transaction_id : identifiant attendu.');
  if (typeof reason !== 'string' || !(SALE_REVERSAL_REASONS as readonly string[]).includes(reason))
    throw unprocessable('reason : valeur inconnue.');
  let cleanNote: string | null = null;
  if (note !== undefined && note !== null) {
    if (typeof note !== 'string' || note.length > 140)
      throw unprocessable('note : texte de 140 caractères au plus.');
    cleanNote = note.trim() === '' ? null : note;
  }
  let vendorSessionId: string | null = null;
  if (session !== undefined && session !== null) {
    if (typeof session !== 'string' || !isUuid(session))
      throw unprocessable('vendor_session_id : identifiant attendu.');
    vendorSessionId = session;
  }
  return {
    transactionId: tx,
    reason: reason as SaleReversalReason,
    note: cleanNote,
    vendorSessionId,
  };
}

/** Motif de refus : 10 à 200 caractères (bornes aussi tenues en base). */
export function parseSaleReversalRefusal(raw: unknown): string {
  const body = objectBody(raw);
  onlyKeys(body, ['refusal_reason']);
  const reason = body.refusal_reason;
  if (typeof reason !== 'string') throw unprocessable('refusal_reason : texte attendu.');
  const trimmed = reason.trim();
  if (trimmed.length < 10 || trimmed.length > 200)
    throw unprocessable('refusal_reason : texte de 10 à 200 caractères.');
  return trimmed;
}

export function parseSaleReversalStatus(raw: unknown): SaleReversalStatus | undefined {
  if (raw === undefined || raw === '') return undefined;
  if (typeof raw !== 'string' || !(SALE_REVERSAL_STATUSES as readonly string[]).includes(raw))
    throw unprocessable('status : PENDING, VALIDATED ou REFUSED attendu.');
  return raw as SaleReversalStatus;
}

export function parseTransactionFilter(raw: unknown): string | undefined {
  if (raw === undefined || raw === '') return undefined;
  if (typeof raw !== 'string' || !isUuid(raw))
    throw unprocessable('transaction_id : identifiant attendu.');
  return raw;
}

/**
 * Colonnes lues pour `SaleReversalRequest`. Le montant est celui des débits de la vente sur les portefeuilles
 * (le miroir de la lecture de l'annulation : `reversePayment`) ; aucune coordonnée de festivalier.
 */
export const SALE_REVERSAL_SELECT = `
  r.id, r.event_id, r.transaction_id, r.device_id, d.pos_id, r.reason, r.note, r.status, r.refusal_reason,
  r.created_at, r.decided_at, r.reversal_tx_id, du.display_name AS decided_by_name,
  vp.display_name AS vendor_display_name, t.recorded_at AS sale_recorded_at, l.currency,
  (SELECT coalesce(sum(p.amount), 0)::text FROM posting p JOIN account a ON a.id = p.account_id
    WHERE p.transaction_id = r.transaction_id AND p.amount > 0
      AND a.purpose IN ('WALLET_PAID','WALLET_PROMO')) AS amount`;
export const SALE_REVERSAL_FROM = `
  FROM sale_reversal_request r
  JOIN device d ON d.id = r.device_id
  JOIN journal_transaction t ON t.id = r.transaction_id
  JOIN ledger l ON l.id = t.ledger_id
  LEFT JOIN vendor_public vp ON vp.id = r.vendor_id
  LEFT JOIN app_user du ON du.id = r.decided_by`;

export interface SaleReversalRow {
  id: string;
  event_id: string;
  transaction_id: string;
  device_id: string;
  pos_id: string | null;
  reason: SaleReversalReason;
  note: string | null;
  status: SaleReversalStatus;
  refusal_reason: string | null;
  created_at: Date;
  decided_at: Date | null;
  reversal_tx_id: string | null;
  decided_by_name: string | null;
  vendor_display_name: string | null;
  sale_recorded_at: Date;
  currency: string;
  amount: string;
}

const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);

/** Ce que le terminal voit : aucun identifiant de personne, seulement le nom du superviseur qui a décidé. */
export function saleReversalDeviceDto(row: SaleReversalRow) {
  return {
    request_id: row.id,
    transaction_id: row.transaction_id,
    status: row.status,
    reason: row.reason,
    note: row.note,
    refusal_reason: row.refusal_reason,
    decided_by_name: row.decided_by_name,
    created_at: row.created_at.toISOString(),
    decided_at: iso(row.decided_at),
  };
}

export function saleReversalDto(row: SaleReversalRow) {
  return {
    ...saleReversalDeviceDto(row),
    device_id: row.device_id,
    pos_id: row.pos_id,
    vendor_display_name: row.vendor_display_name ?? '',
    amount: Number(row.amount),
    currency: row.currency.trim(),
    sale_recorded_at: row.sale_recorded_at.toISOString(),
    reversal_tx_id: row.reversal_tx_id,
  };
}
