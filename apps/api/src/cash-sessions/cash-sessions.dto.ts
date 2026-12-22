// Corps et réponses des sessions de caisse (mission 6, lot WP08, T037 à T040 ; contrat `CashSession`).
// Comptage à l'aveugle : la vue `AGENT` n'a JAMAIS `expected_amount` ni `difference` (clés présentes, valeur
// `null`, forme du contrat) ; la vue `MANAGER` ne les rend qu'une fois la session `CLOSED`.
import { OTHER_METHOD_SUFFIXES, type OtherMethod } from '../ledger/builders/festival/topup';
import { isUuid, objectBody, unprocessable } from '../organization/platform/platform.dto';

/** Vue d'une session : `AGENT` = `CASHIER` ; `MANAGER` = `SUPERVISOR` ou `ORGANIZER_ADMIN` de l'événement. */
export type CashSessionView = 'AGENT' | 'MANAGER';

/** Note d'un comptage : la base accepte 200 caractères au plus (contrat : 500, la plus stricte l'emporte). */
export const NOTE_MAX = 200;

export interface CashSessionRow {
  cash_session_id: string;
  cash_account_id: string;
  event_id: string;
  device_id: string;
  opened_by: string;
  opened_at: Date;
  status: 'OPEN' | 'CLOSING' | 'CLOSED';
  closed_by: string | null;
  closed_at: Date | null;
  counted_amount: string | null;
  expected_amount: string | null;
  close_tx_id: string | null;
  cash_diff_anomaly_id: string | null;
  last_count_amount: string | null;
  last_count_at: Date | null;
  last_count_by: string | null;
  /** Déclarés du dernier comptage, par moyen. */
  other_declared: { other_method: OtherMethod; amount: number }[] | null;
  /** Attendu figé par la `CASH_CLOSE`, par code de compte `A-AUTRE-<suffixe>`. */
  other_expected: Record<string, number> | null;
}

export interface OtherLineDto {
  other_method: OtherMethod;
  amount: number;
  expected_amount: number | null;
  difference: number | null;
}

export interface CashSessionDto {
  cash_session_id: string;
  cash_account_id: string;
  device_id: string;
  status: 'OPEN' | 'CLOSED';
  opened_by: string;
  opened_at: string;
  last_count: { counted_amount: number; counted_at: string; counted_by: string } | null;
  closed_at: string | null;
  closed_by: string | null;
  counted_amount: number | null;
  expected_amount: number | null;
  cash_close_transaction_id: string | null;
  difference: number | null;
  cash_diff_anomaly_id: string | null;
  other_lines: OtherLineDto[] | null;
}

const num = (value: string | null): number | null => (value === null ? null : Number(value));

export function toDto(row: CashSessionRow, view: CashSessionView): CashSessionDto {
  // `CLOSING` n'existe que dans la transaction de fermeture : jamais visible après validation.
  const closed = row.status === 'CLOSED';
  const revealed = view === 'MANAGER' && closed;
  const counted = num(row.counted_amount);
  const expected = num(row.expected_amount);
  return {
    cash_session_id: row.cash_session_id,
    cash_account_id: row.cash_account_id,
    device_id: row.device_id,
    status: closed ? 'CLOSED' : 'OPEN',
    opened_by: row.opened_by,
    opened_at: row.opened_at.toISOString(),
    last_count:
      row.last_count_amount === null
        ? null
        : {
            counted_amount: Number(row.last_count_amount),
            counted_at: row.last_count_at!.toISOString(),
            counted_by: row.last_count_by!,
          },
    closed_at: closed && row.closed_at ? row.closed_at.toISOString() : null,
    closed_by: closed ? row.closed_by : null,
    counted_amount: closed ? counted : null,
    expected_amount: revealed ? expected : null,
    cash_close_transaction_id: closed ? row.close_tx_id : null,
    difference: revealed && counted !== null && expected !== null ? counted - expected : null,
    // Masquée à la vue AGENT (aveugle) : l'existence d'une anomalie d'écart révélerait le théorique.
    cash_diff_anomaly_id: revealed ? row.cash_diff_anomaly_id : null,
    // Contrat : `null` pour la vue AGENT avant la fermeture.
    other_lines: view === 'AGENT' && !closed ? null : otherLines(row, revealed),
  };
}

/**
 * Déclarés par moyen ; l'attendu et l'écart seulement si `revealed` (vue `MANAGER`, session
 * fermée).
 */
function otherLines(row: CashSessionRow, revealed: boolean): OtherLineDto[] | null {
  if (!row.other_declared) return null;
  return row.other_declared.map(({ other_method, amount }) => {
    // Aucune ligne dans la `CASH_CLOSE` pour le compte : attendu nul.
    const expected = revealed
      ? (row.other_expected?.[`A-AUTRE-${OTHER_METHOD_SUFFIXES[other_method]}`] ?? 0)
      : null;
    return {
      other_method,
      amount,
      expected_amount: expected,
      difference: expected === null ? null : amount - expected,
    };
  });
}

/** Corps d'ouverture : seul `cash_account_id` (facultatif) ; tout autre champ, `device_id` compris : 422. */
export function parseOpen(raw: unknown): { cashAccountId: string | null } {
  const body = bodyOf(raw);
  const foreign = Object.keys(body).filter((key) => key !== 'cash_account_id');
  if (foreign.length > 0) throw unprocessable(`Champ inconnu : ${foreign.join(', ')}.`);
  const id = body.cash_account_id;
  if (id === undefined) return { cashAccountId: null };
  if (!isUuid(id)) throw unprocessable('cash_account_id : UUID attendu.');
  return { cashAccountId: id };
}

export interface OtherTotal {
  method: OtherMethod;
  amount: bigint;
}

export interface CountInput {
  amount: bigint;
  note: string | null;
  others: OtherTotal[];
}

/**
 * Corps de comptage : `counted_amount` entier ≥ 0, `counted_at` ISO (validé, non retenu), `note` et
 * `other_totals` facultatifs.
 */
export function parseCount(raw: unknown): CountInput {
  const body = bodyOf(raw);
  const foreign = Object.keys(body).filter(
    (key) => !['counted_amount', 'counted_at', 'note', 'other_totals'].includes(key),
  );
  if (foreign.length > 0) throw unprocessable(`Champ inconnu : ${foreign.join(', ')}.`);
  const amount = amountOf(body.counted_amount, 'counted_amount');
  const at = body.counted_at;
  if (typeof at !== 'string' || Number.isNaN(Date.parse(at)))
    throw unprocessable('counted_at : date-heure ISO 8601 attendue.');
  let note: string | null = null;
  if (body.note !== undefined) {
    if (typeof body.note !== 'string' || body.note.length > NOTE_MAX)
      throw unprocessable(`note : texte de ${NOTE_MAX} caractères au plus.`);
    note = body.note;
  }
  return { amount, note, others: parseOtherTotals(body.other_totals) };
}

function amountOf(value: unknown, field: string): bigint {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    Object.is(value, -0)
  )
    throw unprocessable(`${field} : entier positif ou nul attendu.`);
  return BigInt(value);
}

/** `other_totals` : un élément `{ other_method, amount }` par moyen au plus. */
function parseOtherTotals(raw: unknown): OtherTotal[] {
  if (raw === undefined) return [];
  // Au plus un élément par moyen connu : moyens et doublons contrôlés ci-dessous (contrat : 5 au
  // plus).
  if (!Array.isArray(raw)) throw unprocessable('other_totals : tableau attendu.');
  const totals = raw.map((item: unknown) => {
    const line = bodyOf(item ?? '');
    if (Object.keys(line).some((key) => key !== 'other_method' && key !== 'amount'))
      throw unprocessable('other_totals : seuls other_method et amount sont admis.');
    const method = line.other_method;
    if (typeof method !== 'string' || !Object.hasOwn(OTHER_METHOD_SUFFIXES, method))
      throw unprocessable('other_totals : other_method inconnu.');
    return { method: method as OtherMethod, amount: amountOf(line.amount, 'other_totals.amount') };
  });
  if (new Set(totals.map((t) => t.method)).size !== totals.length)
    throw unprocessable('other_totals : un seul total par moyen.');
  return totals;
}

function bodyOf(raw: unknown): Record<string, unknown> {
  // Corps absent (`undefined`/vide) pour l'ouverture : objet vide.
  if (raw === undefined || raw === null) return {};
  try {
    return objectBody(raw);
  } catch {
    throw unprocessable('Corps JSON (objet) attendu.');
  }
}

export interface ListFilter {
  status: 'OPEN' | 'CLOSED' | null;
}

export function parseListStatus(raw: unknown): ListFilter['status'] {
  if (raw === undefined || raw === '') return null;
  if (raw === 'OPEN' || raw === 'CLOSED') return raw;
  throw unprocessable('status : OPEN ou CLOSED attendu.');
}
