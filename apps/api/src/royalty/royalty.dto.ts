// Corps, filtres et vues de la redevance de la plateforme (mission 14i, WP04 ; interfaces-lots §1). Validation
// stricte : champ mal formé ⇒ 422. Un `operator_id` reçu dans un corps n'est jamais lu (le prestataire vient du
// chemin ou de la personne authentifiée).
import { ProblemException } from '../errors/problem';
import {
  objectBody,
  pageRequest,
  type PageRequest,
  unprocessable,
} from '../organization/platform/platform.dto';

export type RoyaltyStatus = 'TO_VALIDATE' | 'TO_PAY' | 'PAID' | 'BLOCKED' | 'CONTESTED';
export const ROYALTY_STATUSES: readonly RoyaltyStatus[] = [
  'TO_VALIDATE',
  'TO_PAY',
  'PAID',
  'BLOCKED',
  'CONTESTED',
];

export const DEFAULT_CONTEST_DAYS = 15;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Page par curseur : curseur ou limite illisible ⇒ 422 (contrat des routes de redevance). */
export function royaltyPage(cursor: string | undefined, limit: string | undefined): PageRequest {
  try {
    return pageRequest(cursor, limit);
  } catch (error) {
    if (error instanceof ProblemException) throw unprocessable('Curseur ou limite invalide.');
    throw error;
  }
}

export interface RoyaltyListFilter {
  status: RoyaltyStatus | null;
  operatorId: string | null;
}

export function parseListFilter(status: unknown, operatorId: unknown): RoyaltyListFilter {
  let parsedStatus: RoyaltyStatus | null = null;
  if (status !== undefined && status !== '') {
    if (typeof status !== 'string' || !ROYALTY_STATUSES.includes(status as RoyaltyStatus))
      throw unprocessable('status : état de ligne inconnu.');
    parsedStatus = status as RoyaltyStatus;
  }
  let parsedOperator: string | null = null;
  if (operatorId !== undefined && operatorId !== '') {
    if (typeof operatorId !== 'string' || !UUID.test(operatorId))
      throw unprocessable('operator_id : identifiant attendu.');
    parsedOperator = operatorId;
  }
  return { status: parsedStatus, operatorId: parsedOperator };
}

function text(value: unknown, name: string, min: number, max: number): string {
  if (typeof value !== 'string') throw unprocessable(`${name} : texte attendu.`);
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max)
    throw unprocessable(`${name} : texte de ${min} à ${max} caractères.`);
  return trimmed;
}

/** `RoyaltyLineValidate` : `{ note? }` (10 à 500 caractères). */
export function parseValidate(raw: unknown): { note: string | null } {
  const body = raw === undefined || raw === null ? {} : objectBody(raw);
  if (body.note === undefined || body.note === null) return { note: null };
  return { note: text(body.note, 'note', 10, 500) };
}

/** `RoyaltyLineReason` : `{ reason }` (10 à 500 caractères). */
export function parseReason(raw: unknown): { reason: string } {
  const body = objectBody(raw);
  return { reason: text(body.reason, 'reason', 10, 500) };
}

/**
 * `RoyaltyPaymentConfirm` : `{ paid_on, reference, payout_id? }`. `payout_id` est exigé par la base
 * pour un événement `PLATFORM` et refusé hors de ce modèle (`CL101`, ADR-413).
 */
export function parsePayment(raw: unknown): {
  paidOn: string;
  reference: string;
  payoutId: string | null;
} {
  const body = objectBody(raw);
  const paidOn = body.paid_on;
  if (typeof paidOn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(paidOn))
    throw unprocessable('paid_on : date AAAA-MM-JJ attendue.');
  const parsed = new Date(`${paidOn}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== paidOn)
    throw unprocessable('paid_on : date inexistante.');
  const payoutId = body.payout_id ?? null;
  if (payoutId !== null && (typeof payoutId !== 'string' || !UUID.test(payoutId)))
    throw unprocessable('payout_id : identifiant de versement attendu.');
  return { paidOn, reference: text(body.reference, 'reference', 1, 64), payoutId };
}

/** `RoyaltyContestDelaySet` : `{ days }`, entier de 1 à 90. */
export function parseDelay(raw: unknown): { days: number } {
  const body = objectBody(raw);
  const days = body.days;
  if (typeof days !== 'number' || !Number.isInteger(days) || days < 1 || days > 90)
    throw unprocessable('days : entier de 1 à 90 attendu.');
  return { days };
}

export interface RoyaltyRow {
  id: string;
  operator_id: string;
  operator_name: string;
  event_id: string;
  event_name: string;
  currency: string;
  amount_ttc: string;
  amount_ht: string;
  amount_tax: string;
  status: RoyaltyStatus;
  contest_expired: boolean;
  block_reason: string | null;
  contest_reason: string | null;
  contested_at: Date | null;
  contest_deadline: Date | null;
  validation_note: string | null;
  paid_on: string | null;
  payment_reference: string | null;
  created_at: Date;
  updated_at: Date;
}

function amountOf(value: string): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n))
    throw new ProblemException('INTERNAL_ERROR', {
      detail: 'Montant hors de la plage entière sûre.',
    });
  return n;
}

/** Vue `RoyaltyLine` du contrat (aucune colonne interne : `status_before_block`, `paid_by`). */
export function royaltyDto(row: RoyaltyRow) {
  return {
    line_id: row.id,
    operator_id: row.operator_id,
    operator_name: row.operator_name,
    event_id: row.event_id,
    event_name: row.event_name,
    currency: row.currency,
    amount_ttc: amountOf(row.amount_ttc),
    amount_ht: amountOf(row.amount_ht),
    amount_tax: amountOf(row.amount_tax),
    status: row.status,
    contest_expired: row.contest_expired,
    block_reason: row.block_reason,
    contest_reason: row.contest_reason,
    contested_at: row.contested_at?.toISOString() ?? null,
    contest_deadline: row.contest_deadline?.toISOString() ?? null,
    validation_note: row.validation_note,
    paid_on: row.paid_on,
    payment_reference: row.payment_reference,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}
