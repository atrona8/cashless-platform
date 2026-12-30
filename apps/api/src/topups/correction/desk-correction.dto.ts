// Corps de `correctDeskTopup` (contrat `DeskTopupCorrectionRequest` ; mission RE, lot WP04). La recharge visée vient
// du chemin ; aucun champ ne désigne un portefeuille, une caisse ni une personne. Tout champ inconnu est refusé,
// et toute forme invalide rend `422 VALIDATION_FAILED` (seul statut de forme métier du contrat).
import type { components } from '@cashless/contracts';
import { chainedContent, contentSha256 } from '@cashless/shared-rules';
import { ProblemException } from '../../errors/problem';
import { parseCashSessionId } from '../../media/lifecycle/lifecycle.dto';
import { parseTap, type TapInput } from '../../media/taps/taps.dto';
import {
  amountField,
  dateTimeField,
  enumField,
  intField,
  objectBody,
  unprocessable,
} from '../../organization/platform/platform.dto';

type Request = components['schemas']['DeskTopupCorrectionRequest'];
export type CorrectionReason = components['schemas']['CashTopupCorrectionReason'];

const MODES: readonly Request['mode'][] = ['CORRECT', 'CANCEL'];
const REASONS: readonly CorrectionReason[] = ['AMOUNT_ERROR', 'WRONG_MEDIA', 'CASH_NOT_RECEIVED'];
const FIELDS = new Set([
  'mode',
  'corrected_amount',
  'currency',
  'reason',
  'tap_id',
  'tap',
  'cash_session_id',
  'occurred_at',
]);

export interface CorrectionInput {
  mode: Request['mode'];
  /** `null` : annulation totale. */
  correctedAmount: bigint | null;
  currency: string;
  reason: CorrectionReason;
  tap: TapInput | null;
  tapId: number | null;
  cashSessionId: string;
  /** Heure du terminal : informative, jamais l'heure d'écriture. */
  occurredAt: Date;
}

function parseBody(raw: unknown): CorrectionInput {
  const body = objectBody(raw);
  const unknown = Object.keys(body).filter((key) => !FIELDS.has(key));
  if (unknown.length > 0) throw unprocessable(`${unknown.join(', ')} : champ inconnu.`);
  const mode = enumField(body, 'mode', MODES, 'required')!;
  const amount = amountField(body, 'corrected_amount', false);
  if (mode === 'CANCEL' && body.corrected_amount !== undefined)
    throw unprocessable('corrected_amount : interdit avec mode = CANCEL.');
  if (mode === 'CORRECT' && (amount === undefined || amount === null || BigInt(amount) <= 0n))
    throw unprocessable('corrected_amount : montant strictement positif obligatoire.');
  if (typeof body.currency !== 'string' || body.currency === '')
    throw unprocessable('currency : devise attendue.');
  const reason = enumField(body, 'reason', REASONS, 'required')!;
  const tapId = intField(body, 'tap_id', 0, Number.MAX_SAFE_INTEGER, 'optional') ?? null;
  const tap = body.tap === undefined || body.tap === null ? null : parseTap(body.tap);
  if ((tap === null) === (tapId === null))
    throw unprocessable('tap ou tap_id : exactement une lecture du bracelet attendue.');
  const cashSessionId = parseCashSessionId(body);
  if (cashSessionId === null) throw unprocessable('Champ obligatoire : cash_session_id.');
  return {
    mode,
    correctedAmount: mode === 'CORRECT' ? BigInt(amount!) : null,
    currency: body.currency,
    reason,
    tap,
    tapId,
    cashSessionId,
    occurredAt: dateTimeField(body, 'occurred_at', 'required')!,
  };
}

export function parseCorrection(raw: unknown): CorrectionInput {
  try {
    return parseBody(raw);
  } catch (error) {
    if (error instanceof ProblemException && error.code === 'VALIDATION_FAILED')
      throw unprocessable(error.detail ?? 'Corps invalide.');
    throw error;
  }
}

/**
 * Contenu de la demande au registre des numéros (sync_protocol.md §3.3), calculé sur le corps tel que reçu ;
 * `null` si le corps n'est pas un objet. Opération en ligne seulement : aucun lot hors ligne ne la porte.
 */
export function correctionContent(
  seq: bigint,
  transactionId: string,
  body: unknown,
): Buffer | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  const raw = body as Record<string, unknown>;
  return contentSha256(
    chainedContent({
      seq,
      type: 'REVERSAL',
      occurred_at: raw.occurred_at,
      reverses_transaction_id: transactionId,
      amount: raw.corrected_amount,
      currency: raw.currency,
      tap: raw.tap,
    }),
  );
}
