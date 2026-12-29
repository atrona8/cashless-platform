// Ce qu'il reste à prendre sur le premier crédit payé d'un portefeuille (ADR-441 ; SPECIFICATION
// §5.4, §7.8, §7.9). Fonctions de lecture, sans dépendance d'injection : le guichet, le PSP,
// l'activation, la lecture d'un bracelet et l'app festivalier lisent la même règle.
import { fee, type FeeRule } from '@cashless/shared-rules';
import type { TxClient } from '../db/tenant-tx';

/** Un bracelet du portefeuille dont le premier crédit payé reste à venir. */
export interface PendingSupport {
  mediaId: string;
  /** Rang du rattachement (clé d'écriture par bracelet et par rattachement). */
  seq: number;
  fee: bigint;
  /** Caution de mode C (`FROM_BALANCE`) ; 0 s'il n'y en a pas ou si elle est déjà détenue ou due. */
  deposit: bigint;
}

/**
 * `CHARGE` : événement en service, à prendre maintenant. `WAIVE` : les ventes sont finies, aucune
 * écriture nouvelle : rien n'est pris ni réclamé. `DEFER` : la passerelle détient l'autorité de
 * débit, aucun débit central : rien n'est pris, la marque reste à payer.
 */
export type ChargeMode = 'CHARGE' | 'WAIVE' | 'DEFER';

export async function chargeMode(client: TxClient, ledgerId: string): Promise<ChargeMode> {
  const { rows } = await client.query<{
    event_status: string;
    ledger_status: string;
    debit_authority: string;
  }>(
    `SELECT e.status::text AS event_status, l.status AS ledger_status, l.debit_authority
       FROM ledger l JOIN event e ON l.scope_type = 'EVENT' AND e.id = l.scope_id
      WHERE l.id = $1`,
    [ledgerId],
  );
  const row = rows[0];
  if (!row || row.event_status !== 'LIVE' || row.ledger_status !== 'OPEN') return 'WAIVE';
  return row.debit_authority === 'EDGE' ? 'DEFER' : 'CHARGE';
}

/**
 * Règle de frais d'activation en vigueur à la date : montant fixe par bracelet, pris sur le solde
 * payé au profit de l'organisateur. `null` : aucune.
 */
export async function activationRule(
  client: TxClient,
  eventId: string,
  at: Date,
): Promise<FeeRule | null> {
  const { rows } = await client.query<{
    id: string;
    fixed_amount: bigint;
    min_amount: bigint | null;
    max_amount: bigint | null;
  }>(
    `SELECT id, fixed_amount, min_amount, max_amount FROM fee_rule
      WHERE scope_type = 'EVENT' AND scope_id = $1 AND payer_purpose = 'WALLET_PAID'
        AND beneficiary_purpose = 'ORG_FFEST' AND basis = 'PER_MEDIA'
        AND valid_from <= $2 AND (valid_to IS NULL OR valid_to > $2)
      ORDER BY version DESC LIMIT 1`,
    [eventId, at],
  );
  const row = rows[0];
  return row
    ? { id: row.id, rateBps: 0n, fixed: row.fixed_amount, min: row.min_amount, max: row.max_amount }
    : null;
}

const feeAmount = (rule: FeeRule | null): bigint => (rule ? fee(0n, rule) : 0n);

/** `lock` : bracelets du portefeuille puis son verrou, avant les soldes (migration 0160). */
export async function readPending(
  client: TxClient,
  walletId: string,
  eventId: string,
  at: Date,
  lock = false,
): Promise<PendingSupport[]> {
  if (lock) await client.query('SELECT lock_activation($1)', [walletId]);
  const { rows } = await client.query<{
    media_id: string;
    assignment_seq: number;
    deposit_amount: bigint;
  }>('SELECT media_id, assignment_seq, deposit_amount FROM activation_pending($1)', [walletId]);
  if (rows.length === 0) return [];
  const amount = feeAmount(await activationRule(client, eventId, at));
  return rows.map((row) => ({
    mediaId: row.media_id,
    seq: row.assignment_seq,
    fee: amount,
    deposit: BigInt(row.deposit_amount),
  }));
}

export function totalDue(items: readonly PendingSupport[]): bigint {
  return items.reduce((sum, item) => sum + item.fee + item.deposit, 0n);
}

/** Minimum du prochain crédit payé d'un portefeuille, pour l'affichage avant la saisie. */
export async function walletMinimum(
  client: TxClient,
  walletId: string,
  ledgerId: string,
  eventId: string,
): Promise<bigint> {
  if ((await chargeMode(client, ledgerId)) !== 'CHARGE') return 0n;
  return totalDue(await readPending(client, walletId, eventId, new Date()));
}

/** Même minimum pour un bracelet neuf, pas encore rattaché : frais et caution de son lot. */
export async function newMediaMinimum(
  client: TxClient,
  mediaId: string,
  eventId: string,
): Promise<bigint> {
  const { rows } = await client.query<{ ledger_id: string; deposit: bigint }>(
    `SELECT l.id AS ledger_id,
            CASE WHEN b.deposit_mode = 'FROM_BALANCE' THEN b.deposit_amount ELSE 0 END AS deposit
       FROM media m
       JOIN media_batch b ON b.id = m.batch_id
       JOIN event e ON e.id = $2 AND e.organizer_id = b.organizer_id
                   AND (b.event_id IS NULL OR b.event_id = e.id)
       JOIN ledger l ON l.scope_type = 'EVENT' AND l.scope_id = e.id
      WHERE m.id = $1`,
    [mediaId, eventId],
  );
  const row = rows[0];
  if (!row || (await chargeMode(client, row.ledger_id)) !== 'CHARGE') return 0n;
  return feeAmount(await activationRule(client, eventId, new Date())) + BigInt(row.deposit);
}

/**
 * Plus petit montant à payer dont le net, après les frais du moyen de paiement à la charge du
 * festivalier, couvre `due`.
 */
export function minimumToPay(due: bigint, methodFee: FeeRule | null): bigint {
  if (due <= 0n || methodFee === null) return due;
  const net = (amount: bigint): bigint => amount - fee(amount, methodFee);
  let amount = due;
  // Borné : avec un taux de 100 %, aucun montant ne couvrirait ; le crédit serait alors refusé.
  for (let turn = 0; turn < 64 && net(amount) < due; turn += 1) amount += due - net(amount);
  while (amount > 1n && net(amount - 1n) >= due) amount -= 1n;
  return amount;
}
