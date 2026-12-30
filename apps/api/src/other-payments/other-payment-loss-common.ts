// Ce que partagent les trois actions de perte « Autre » (simple, groupée, annulation ; ADR-477).
// Verrou d'abord : toute écriture d'une perte ou de son annulation prend le verrou exclusif de la
// session AVANT `engine.execute`. Dans l'ordre inverse, l'écriture tient les soldes pendant qu'elle
// attend le verrou qu'un rapprochement ou une annulation détient : interblocage (`40P01`).
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { resolveProblem } from '../errors/problem.filter';
import { isSqlError } from '../errors/sqlstate-map';
import { unprocessable } from '../organization/platform/platform.dto';

/**
 * Rôles qui demandent et approuvent : le contrat nomme ceux-là, jamais d'autres (test de bornage).
 */
export const OTHER_PAYMENT_LOSS_ROLES = ['ORGANIZER_ADMIN', 'OPERATOR_ADMIN'] as const;

export const LOSS_REASON_MIN = 3;
export const LOSS_REASON_MAX = 500;

/** Le plafond est le solde d'`A-TRANSIT` du grand livre entier, pas la dette d'un seul guichet. */
export const OVER_DEBT = 'Perte supérieure à l’argent en transit de l’événement.';
/**
 * La dette du guichet que la perte réduit naît à la fermeture (SPEC §11.3). Avant, une perte
 * couverte par d'autres fonds d'`A-TRANSIT`, puis un montant non déclaré à la fermeture,
 * chargeraient deux fois le payeur.
 */
export const SESSION_NOT_CLOSED = 'La session de caisse de l’achat n’est pas fermée.';

/**
 * La fermeture a déjà imputé au payeur ce que le caissier n'a pas déclaré : une perte ne porte que
 * sur l'argent déclaré et jamais rapproché (ADR-426).
 */
export const ALREADY_CHARGED =
  'Le manque de ce moyen est déjà imputé au payeur à la fermeture de la caisse : ' +
  'la perte dépasse le total déclaré et non rapproché.';

export const conflict = (detail: string) => new ProblemException('CONFLICT_STATE', { detail });

/** Première instruction de toute écriture d'une perte ou d'une annulation ; rejouable. */
export async function lockSession(client: TxClient, sessionId: string): Promise<void> {
  await client.query('SELECT other_payment_session_lock($1)', [sessionId]);
}

export interface LossState {
  /** Attendu moins déclaré ; 0 tant que la session n'est pas fermée. */
  shortfall: number;
  /** Reste qu'une perte peut prendre ; `null` si la session n'est pas fermée. */
  room: number | null;
  remainingIds: string[];
  /** Somme des achats restants. */
  remainingSum: number;
}

/** État d'une session et d'un moyen, lu en base ; `undefined` pour une session invisible. */
export async function readLossState(
  client: TxClient,
  sessionId: string,
  method: string,
): Promise<LossState | undefined> {
  const { rows } = await client.query<{
    shortfall: string;
    room: string | null;
    remaining_ids: string[];
    remaining_sum: string;
  }>(
    `SELECT s.shortfall::text, s.room::text, s.remaining_ids::text[] AS remaining_ids,
            (SELECT coalesce(sum(o.amount), 0) FROM other_payment o
              WHERE o.id = ANY (s.remaining_ids))::text AS remaining_sum
       FROM other_payment_loss_state($1, $2) s`,
    [sessionId, method],
  );
  const state = rows[0];
  return (
    state && {
      shortfall: Number(state.shortfall),
      room: state.room === null ? null : Number(state.room),
      remainingIds: state.remaining_ids,
      remainingSum: Number(state.remaining_sum),
    }
  );
}

/** La dette que l'écriture peut réduire ; la base le refait à l'exécution (CL007). */
export async function transitBalance(client: TxClient, ledgerId: string): Promise<number> {
  const { rows } = await client.query<{ balance: string }>(
    `SELECT coalesce(sum(b.balance), 0)::text AS balance
       FROM account a JOIN account_balance b ON b.account_id = a.id
      WHERE a.ledger_id = $1 AND a.code = 'A-TRANSIT'`,
    [ledgerId],
  );
  return Number(rows[0]!.balance);
}

/** Une seule demande en attente par cible (et par moyen pour la perte groupée). */
export async function hasPendingRequest(
  client: TxClient,
  operatorId: string,
  action: string,
  targetId: string,
  otherMethod: string | null = null,
): Promise<boolean> {
  const { rowCount } = await client.query(
    `SELECT 1 FROM approval_request
      WHERE operator_id = $1 AND action = $2 AND target_id = $3
        AND ($4::text IS NULL OR payload ->> 'other_method' = $4)
        AND status = 'PENDING' AND expires_at >= clock_timestamp()`,
    [operatorId, action, targetId, otherMethod],
  );
  return Boolean(rowCount);
}

/** Deux demandes simultanées sur la même cible : la seconde attend et voit la première. */
export async function lockRequest(client: TxClient, key: string): Promise<void> {
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
}

/**
 * Refus SQL connu → erreur métier avec un motif lisible (la demande passe FAILED) ; le reste repart
 * tel quel.
 */
export function sqlFailure(error: unknown, details: Readonly<Record<string, string>>): unknown {
  if (!isSqlError(error) || !(error.code in details)) return error;
  const problem = resolveProblem(error);
  return new ProblemException(problem.code, {
    status: problem.status,
    detail: details[error.code]!,
  });
}

export function objectOf(raw: unknown): Record<string, unknown> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    throw unprocessable('Corps JSON (objet) attendu.');
  return raw as Record<string, unknown>;
}

/** Objet sans autre clé que `allowed`. */
export function onlyFields(raw: unknown, allowed: readonly string[], message = 'Champ inconnu') {
  const body = objectOf(raw);
  const foreign = Object.keys(body).filter((key) => !allowed.includes(key));
  if (foreign.length > 0) throw unprocessable(`${message} : ${foreign.join(', ')}.`);
  return body;
}

export function amountOf(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0)
    throw unprocessable('amount : entier strictement positif attendu.');
  return value;
}

export function reasonOf(value: unknown): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (
    text.length < LOSS_REASON_MIN ||
    text.length > LOSS_REASON_MAX ||
    /[\r\n\u2028\u2029]|\p{Cs}/u.test(value as string) ||
    (value as string).includes('\u0000')
  )
    throw unprocessable(
      `reason : texte d’une ligne de ${LOSS_REASON_MIN} à ${LOSS_REASON_MAX} caractères.`,
    );
  return text;
}
