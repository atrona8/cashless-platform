// Grand livre conforme au modèle d'argent unique (mission MU, ADR-407) : la plateforme émet les UV
// et tient la banque et les comptes PSP, le détenteur du guichet tient les caisses et le transit ;
// une UV d'achat passe toujours par `C-CONVERSION`. Amorçage seulement : `db` est la connexion
// propriétaire (`withOwner`), et aucune règle de la base n'est désactivée.
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';

/** Identifiant fixe de la partie des tests : deux créations simultanées n'en font qu'une. */
const TEST_PLATFORM_ID = '00000000-0000-4000-8000-00000000b001';

/** Partie `PLATFORM` qui fait foi (la plus ancienne, comme `open_event_ledger`), ou créée. */
export async function ensurePlatformParty(db: Pick<Client, 'query'>): Promise<string> {
  const oldest = () =>
    db.query<{ id: string }>(
      `SELECT id FROM party WHERE kind = 'PLATFORM' ORDER BY created_at, id LIMIT 1`,
    );
  const found = (await oldest()).rows[0];
  if (found) return found.id;
  await db.query(
    `INSERT INTO party (id, kind, legal_name) VALUES ($1, 'PLATFORM', 'Plateforme (test)')
     ON CONFLICT (id) DO NOTHING`,
    [TEST_PLATFORM_ID],
  );
  return (await oldest()).rows[0]!.id;
}

export interface ConformingLedger {
  ledgerId: string;
  /** Titulaire du grand livre (A-BANQUE et A-PSP-*). */
  platformId: string;
  /** Détenteur du guichet (A-TRANSIT et A-CAISSE-*). */
  deskHolderId: string;
}

/** Ouvre le grand livre d'un événement par `open_event_ledger`, comme le produit. */
export async function openConformingLedger(db: Client, eventId: string): Promise<ConformingLedger> {
  await ensurePlatformParty(db);
  const { rows: opened } = await db.query<{ id: string }>('SELECT open_event_ledger($1) AS id', [
    eventId,
  ]);
  const ledgerId = opened[0]!.id;
  const { rows } = await db.query<{ platform: string; desk: string }>(
    `SELECT l.funds_holder_id AS platform, a.owner_party_id AS desk
       FROM ledger l JOIN account a ON a.ledger_id = l.id AND a.code = 'A-TRANSIT'
      WHERE l.id = $1`,
    [ledgerId],
  );
  return { ledgerId, platformId: rows[0]!.platform, deskHolderId: rows[0]!.desk };
}

/** Compte `A-PSP-<canal>` du titulaire du grand livre (réglages d'`open_psp_accounts`). */
export async function addPspAccount(
  db: Client,
  ledgerId: string,
  channel: string,
): Promise<string> {
  const code = `A-PSP-${channel}`;
  await db.query(
    `INSERT INTO account (operator_id, ledger_id, code, family, purpose, owner_party_id,
                          normal_side, allow_negative, hot)
     SELECT operator_id, id, $2, 'ASSET', 'PSP', funds_holder_id, 'D', true, true
       FROM ledger WHERE id = $1
     ON CONFLICT (ledger_id, code) DO NOTHING`,
    [ledgerId, code],
  );
  const { rows } = await db.query<{ id: string }>(
    'SELECT id FROM account WHERE ledger_id = $1 AND code = $2',
    [ledgerId, code],
  );
  return rows[0]!.id;
}

export interface FundOptions {
  /** Compte d'argent débité ; défaut `A-BANQUE`. */
  moneyAccountCode?: string;
  type?: 'TOPUP' | 'TOPUP_CASH';
  source?: 'PSP_WEBHOOK' | 'ONLINE' | 'BATCH';
  idempotencyKey?: string;
  occurredAt?: Date | string;
}

/**
 * Achat d'UV écrit par `post_transaction` : l'argent entre dans le compte d'argent, est converti
 * par `C-CONVERSION` (soldé dans l'écriture) puis crédite le portefeuille payé. Rend la
 * transaction.
 */
export async function fundWallet(
  db: Client,
  ledgerId: string,
  paidAccountId: string,
  amount: number | bigint,
  options: FundOptions = {},
): Promise<string> {
  const code = options.moneyAccountCode ?? 'A-BANQUE';
  await db.query(
    `SELECT set_config('app.operator_id', operator_id::text, false) FROM ledger WHERE id = $1`,
    [ledgerId],
  );
  const { rows } = await db.query<{ id: string }>(
    `WITH a AS (
       SELECT (SELECT id FROM account WHERE ledger_id = $1 AND code = $4) AS money,
              (SELECT id FROM account WHERE ledger_id = $1 AND code = 'C-CONVERSION') AS conv
     )
     SELECT post_transaction($1, $5, $2, coalesce($6::timestamptz, now()), $7, jsonb_build_array(
              jsonb_build_object('account_id', a.money, 'amount', $3::bigint),
              jsonb_build_object('account_id', a.conv, 'amount', -($3::bigint)),
              jsonb_build_object('account_id', a.conv, 'amount', $3::bigint),
              jsonb_build_object('account_id', $8::uuid, 'amount', -($3::bigint)))) AS id
       FROM a`,
    [
      ledgerId,
      options.idempotencyKey ?? `test-topup:${randomUUID()}`,
      String(amount),
      code,
      options.type ?? 'TOPUP',
      options.occurredAt ?? null,
      options.source ?? 'PSP_WEBHOOK',
      paidAccountId,
    ],
  );
  return rows[0]!.id;
}
