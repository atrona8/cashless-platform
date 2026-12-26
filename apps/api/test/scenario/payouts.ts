// Les versements de fin de scénario (transactions marquées `via` dans scenario_reference.json), joués
// comme en production (ADR-413, ADR-418) : le travail planifié prépare le versement unique, la
// plateforme le valide, la redevance se demande à deux, le résultat est saisi puis validé par une
// autre personne. La base écrit les lignes ; le moteur du serveur ne les construit pas. Les appels
// métier passent par la connexion applicative ; la préparation est celle du travail planifié.
import { randomUUID } from 'node:crypto';
import type { TenantTx } from '../../src/db/tenant-tx';
import { withOwner } from '../support/db';
import { scenario } from '../unit/builders/support/scenario-lines';
import type { ScenarioFixture } from './fixture';

export interface PayoutScenarioTx {
  no: number;
  type: string;
  idempotency_key: string;
  via: 'validate_payout' | 'payout_batch' | 'payout_result';
  of?: string;
  lines: { account: string; amount: number }[];
}

export const PAYOUT_TXS = (scenario.transactions as unknown as PayoutScenarioTx[]).filter(
  (t) => t.via !== undefined,
);

export interface PayoutPeople {
  /** Deux administrateurs de la plateforme : le premier valide et saisit, le second valide. */
  admins: [string, string];
  /** Auteur et valideur de la demande de redevance. */
  requester: string;
  approver: string;
}

/** Ligne comparable, triée par compte : la base ordonne par identifiant de compte. */
export const byAccount = (lines: { account: string; amount: bigint }[]) =>
  [...lines].sort((a, b) => (a.account < b.account ? -1 : a.account > b.account ? 1 : 0));

export const expectedPayoutLines = (t: PayoutScenarioTx) =>
  byAccount(t.lines.map((l) => ({ account: l.account, amount: BigInt(l.amount) })));

/** Date de fin passée : le versement est dû dès les six étapes de clôture faites. */
export async function makePayoutDue(eventId: string): Promise<void> {
  await withOwner((db) =>
    db.query(`UPDATE event SET ends_at = now() - interval '30 days' WHERE id = $1`, [eventId]),
  );
}

export const prepareDuePayouts = () =>
  withOwner((db) => db.query('SELECT ops_prepare_due_payouts(NULL)'));

/** Joue les versements dans l'ordre ; rend la transaction écrite par la base, par numéro. */
export async function playPayouts(
  fx: ScenarioFixture,
  tx: TenantTx,
  people: PayoutPeople,
): Promise<Map<number, string>> {
  const op = fx.parties.OPE;
  const [admin1, admin2] = people.admins;
  const app = (sql: string, values: unknown[]) =>
    tx.run(op, async (client) => (await client.query<{ v: string }>(sql, values)).rows);
  const payouts = new Map<string, string>();
  const written = new Map<number, string>();
  const initiated = async (key: string, payoutId: string) => {
    payouts.set(key, payoutId);
    return withOwner(async (db) => {
      const { rows } = await db.query<{ v: string }>(
        'SELECT initiated_tx_id AS v FROM payout WHERE id = $1',
        [payoutId],
      );
      return rows[0]!.v;
    });
  };

  await makePayoutDue(fx.eventId);
  for (const t of PAYOUT_TXS) {
    if (t.via === 'validate_payout') {
      await prepareDuePayouts();
      const id = await withOwner(async (db) => {
        const { rows } = await db.query<{ id: string }>(
          `SELECT id FROM payout WHERE ledger_id = $1 AND status = 'PREPARED'`,
          [fx.ledgerId],
        );
        if (rows.length !== 1) throw new Error(`T${t.no} : ${rows.length} versement préparé`);
        return rows[0]!.id;
      });
      await app('SELECT validate_payout($1, $2)', [id, admin1]);
      written.set(t.no, await initiated(t.idempotency_key, id));
    } else if (t.via === 'payout_batch') {
      const amount = t.lines.find((l) => l.account === 'L-PLT-VERS')!.amount;
      const request = randomUUID();
      await withOwner(async (db) => {
        await db.query(
          `INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
           VALUES ($1, $2, 'PAYOUT', $3, '{}', $4)`,
          [request, op, fx.ledgerId, people.requester],
        );
        await db.query(
          `UPDATE approval_request SET status = 'APPROVED', decided_by = $2, decided_at = now()
            WHERE id = $1`,
          [request, people.approver],
        );
      });
      const lines = [
        {
          beneficiary: 'PLATFORM',
          beneficiary_id: fx.parties.PLT,
          amount,
          method: 'BANK_TRANSFER',
          iban: 'enc:v1:k1:AAAAAAAAAAAAAAAA',
        },
      ];
      const [row] = await app('SELECT create_payout_batch($1, $2, $3::jsonb, $4, $5) AS v', [
        fx.ledgerId,
        request,
        JSON.stringify(lines),
        people.requester,
        people.approver,
      ]);
      const result = row!.v as unknown as { payout_ids: string[] };
      written.set(t.no, await initiated(t.idempotency_key, result.payout_ids[0]!));
    } else {
      const id = payouts.get(t.of!)!;
      const confirmed = t.type === 'PAYOUT_CONFIRMED';
      await app('SELECT enter_payout_result($1, $2, $3, $4, $5)', [
        id,
        confirmed ? 'CONFIRMED' : 'FAILED',
        confirmed ? t.idempotency_key : null,
        confirmed ? null : t.idempotency_key,
        admin1,
      ]);
      await app('SELECT validate_payout_result($1, 1, $2)', [id, admin2]);
      written.set(
        t.no,
        await withOwner(async (db) => {
          const { rows } = await db.query<{ v: string }>(
            'SELECT settled_tx_id AS v FROM payout WHERE id = $1',
            [id],
          );
          return rows[0]!.v;
        }),
      );
    }
  }
  return written;
}
