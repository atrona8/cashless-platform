// Jeu d'essai des versements (mission 9b, lot WP08 ; modèle unique, mission MU) : deux prestataires,
// l'événement A et son grand livre conforme, des personnes de chaque rôle. Un lot ne paie que la
// plateforme (redevance) et le compte légal : `payee` pose le droit de l'un ou de l'autre (amorçage
// par le propriétaire seulement). Le résultat est saisi puis validé par deux personnes de la
// plateforme. Toute demande, approbation, lecture, export et résultat passe par la ROUTE.
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { startHttpsApp, type HttpsTestApp } from '../../support/app';
import { addPspAccount } from '../../support/conforming-ledger';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';
import { send, type TerminalResponse } from '../../support/test-terminal';

export const IBAN = 'SN08SN0100152000048500003035';
export const MSISDN = '+221770000001';

export interface Merchant {
  partyId: string;
  participationId: string;
  name: string;
}

/** Bénéficiaire qu'un lot peut payer : la plateforme (redevance) ou le compte légal (ADR-420). */
export interface Payee {
  kind: 'PLATFORM' | 'LEGAL';
  /** Partie portée par la ligne en base : la plateforme, ou le prestataire pour le compte légal. */
  partyId: string;
}

export class PayoutWorld {
  w!: MediaWorld;
  api!: HttpsTestApp;
  /** Seconds : même rôle que `w.operatorAdminA` / `w.organizerAdminA`, autre personne. */
  operatorAdmin2!: TestPerson;
  organizerAdmin2!: TestPerson;
  /** Troisième personne : seule habilitée à déclarer un échec (décision 18). */
  operatorAdmin3!: TestPerson;
  organizerAdmin3!: TestPerson;
  operatorAdminB!: TestPerson;
  organizerAdminB!: TestPerson;
  /** Seconde personne de la plateforme : valide le résultat saisi par `w.platformAdmin`. */
  platformAdmin2!: TestPerson;
  platformPartyId = '';
  private fundSeq = 0;

  static async create(): Promise<PayoutWorld> {
    const world = new PayoutWorld();
    world.w = await createMediaWorld();
    world.api = await startHttpsApp(undefined, { identity: world.w.idp });
    const { w } = world;
    await withOwner(async (db) => {
      const person = (
        operatorId: string,
        role: 'OPERATOR_ADMIN' | 'ORGANIZER_ADMIN',
        scopeId: string,
      ) =>
        w.idp.createPerson(db, {
          operatorId,
          roles: [
            { role, scopeType: role === 'OPERATOR_ADMIN' ? 'OPERATOR' : 'ORGANIZER', scopeId },
          ],
        });
      world.operatorAdmin2 = await person(w.ops.a, 'OPERATOR_ADMIN', w.ops.a);
      world.organizerAdmin2 = await person(w.ops.a, 'ORGANIZER_ADMIN', w.ids.organizerA);
      world.operatorAdmin3 = await person(w.ops.a, 'OPERATOR_ADMIN', w.ops.a);
      world.organizerAdmin3 = await person(w.ops.a, 'ORGANIZER_ADMIN', w.ids.organizerA);
      world.operatorAdminB = await person(w.ops.b, 'OPERATOR_ADMIN', w.ops.b);
      world.organizerAdminB = await person(w.ops.b, 'ORGANIZER_ADMIN', w.ids.organizerB);
      world.platformAdmin2 = await w.idp.createPerson(db, {
        operatorId: null,
        roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
      });
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
      // Comptes des PSP, tenus par la plateforme (A-BANQUE est ouvert avec le grand livre).
      for (const channel of ['WAVE', 'OM']) await addPspAccount(db, w.ids.ledgerA, channel);
      // Compte légal : ouvert par le produit seulement si le profil y envoie la casse.
      await db.query(
        `INSERT INTO account (operator_id, ledger_id, code, family, purpose, normal_side,
                              allow_negative)
         SELECT $1, $2, 'L-LEGAL-CASSE', 'CLAIM', 'LEGAL_BREAKAGE', 'C', false
          WHERE NOT EXISTS (SELECT 1 FROM account
            WHERE ledger_id = $2 AND code = 'L-LEGAL-CASSE')`,
        [w.ops.a, w.ids.ledgerA],
      );
    });
    world.platformPartyId = (
      await ownerRows<{ id: string }>('SELECT funds_holder_id AS id FROM ledger WHERE id = $1', [
        world.w.ids.ledgerA,
      ])
    )[0]!.id;
    return world;
  }

  close(): Promise<void> {
    return this.api.close();
  }

  get ledger(): string {
    return this.w.ids.ledgerA;
  }

  /**
   * Crédite un compte de droits par l'attente (écriture réelle du propriétaire, deux personnes
   * distinctes). */
  async fund(code: string, amount: number, ledger = this.ledger): Promise<void> {
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [this.w.ops.a]);
      await db.query(
        `SELECT post_transaction($1, 'ADJUSTMENT', $2, clock_timestamp(), 'BACKOFFICE', jsonb_build_array(
           jsonb_build_object('account_id', (SELECT id FROM account WHERE ledger_id = $1 AND code = 'S-ATTENTE'), 'amount', $4::bigint),
           jsonb_build_object('account_id', (SELECT id FROM account WHERE ledger_id = $1 AND code = $3), 'amount', -$4::bigint)),
           NULL, NULL, $5, $6)`,
        [
          ledger,
          `test-fund:${this.fundSeq++}:${randomUUID()}`,
          code,
          amount,
          this.w.operatorAdminA.userId,
          this.w.organizerAdminA.userId,
        ],
      );
    });
  }

  /** Commerçant neuf, participant à l'événement A, avec `claim` de droit net. */
  async merchant(claim: number, name = `Stand ${randomUUID().slice(0, 8)}`): Promise<Merchant> {
    const partyId = randomUUID();
    const participationId = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, parent_id)
         VALUES ($1, 'MERCHANT', $2, $3, $4)`,
        [partyId, this.w.ops.a, name, this.w.ids.organizerA],
      );
      await db.query(
        `INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
         VALUES ($1, $2, $3, $4, 'EXTERNAL', $4)`,
        [participationId, this.w.ops.a, this.w.ids.eventA, partyId],
      );
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [this.w.ops.a]);
      await db.query('SELECT open_participation_account($1)', [participationId]);
    });
    if (claim > 0) await this.fund(`L-MCH-${participationId}`, claim);
    return { partyId, participationId, name };
  }

  /** Droit net courant d'une partie (vue `party_position`). */
  async net(partyId: string, ledger = this.ledger): Promise<number> {
    const rows = await ownerRows<{ n: string }>(
      `SELECT coalesce((SELECT net_claim FROM party_position WHERE ledger_id = $1 AND owner_party_id = $2), 0)::text AS n`,
      [ledger, partyId],
    );
    return Number(rows[0]!.n);
  }

  /** Droit courant du bénéficiaire : position de la plateforme, ou solde du compte légal. */
  async balance(payee: Payee): Promise<number> {
    if (payee.kind === 'PLATFORM') return this.net(payee.partyId);
    const rows = await ownerRows<{ n: string }>(
      `SELECT coalesce(-sum(p.amount), 0)::text AS n FROM account a
         LEFT JOIN posting p ON p.account_id = a.id
        WHERE a.ledger_id = $1 AND a.code = 'L-LEGAL-CASSE'`,
      [this.ledger],
    );
    return Number(rows[0]!.n);
  }

  /** Porte le droit du bénéficiaire à exactement `claim` (le droit est partagé par la suite). */
  async payee(kind: Payee['kind'], claim: number): Promise<Payee> {
    const payee: Payee = {
      kind,
      partyId: kind === 'PLATFORM' ? this.platformPartyId : this.w.ops.a,
    };
    const delta = claim - (await this.balance(payee));
    if (delta !== 0) await this.fund(kind === 'PLATFORM' ? 'L-PLT-VERS' : 'L-LEGAL-CASSE', delta);
    return payee;
  }

  bo(
    method: 'GET' | 'POST',
    path: string,
    who: TestPerson,
    body?: unknown,
    key: string | null = method === 'POST' ? randomUUID() : null,
  ): Promise<TerminalResponse> {
    return send(
      {
        url: new URL(`${this.api.baseUrl}${path}`),
        method,
        headers: {
          authorization: `Bearer ${who.token}`,
          ...(method === 'POST' ? { 'content-type': 'application/json' } : {}),
          ...(key !== null ? { 'idempotency-key': key } : {}),
        },
        body: method === 'POST' ? JSON.stringify(body ?? {}) : '',
        cert: null,
        key: null,
      },
      this.api.tls.serverCaPem,
    );
  }

  line(payee: Payee | Merchant, amount: number, over: Record<string, unknown> = {}) {
    // Une ligne de commerçant reste écrivable : elle doit être refusée (ADR-418).
    return {
      ...('kind' in payee && payee.kind === 'LEGAL'
        ? { beneficiary_kind: 'LEGAL' }
        : { beneficiary_party_id: payee.partyId }),
      amount,
      currency: 'XOF',
      method: 'WAVE',
      msisdn: MSISDN,
      ...over,
    };
  }

  request(lines: unknown[], who = this.w.operatorAdminA, key = randomUUID(), ledger = this.ledger) {
    return this.bo(
      'POST',
      `/ledgers/${ledger}/payout-batches/approval-requests`,
      who,
      { lines },
      key,
    );
  }

  approve(id: unknown, who = this.operatorAdmin2) {
    return this.bo('POST', `/approval-requests/${String(id)}/approve`, who, {});
  }

  /** Résultat saisi par la plateforme (aucune écriture au grand livre). */
  enter(payoutId: string, body: unknown, who = this.w.platformAdmin, key: string = randomUUID()) {
    return this.bo('POST', `/payouts/${payoutId}/confirm`, who, body, key);
  }

  /** Validation de la saisie par une autre personne de la plateforme. */
  validate(payoutId: string, entryNo = 1, who = this.platformAdmin2) {
    return this.bo('POST', `/payouts/${payoutId}/result-validation`, who, {
      result_entry_no: entryNo,
    });
  }

  /** Saisie puis validation d'un résultat ; rend la réponse de la validation. */
  async settle(payoutId: string, outcome: 'CONFIRMED' | 'FAILED', text = 'REF-1') {
    const entered = await this.enter(
      payoutId,
      outcome === 'CONFIRMED'
        ? { outcome, external_reference: text }
        : { outcome, failure_reason: text },
    );
    if (entered.status !== 200) throw new Error(`saisie : ${entered.status} ${entered.text}`);
    const done = await this.validate(payoutId, Number(entered.body.result_entry_no));
    if (done.status !== 200) throw new Error(`validation : ${done.status} ${done.text}`);
    return done;
  }

  /**
   * Demande puis approbation par une autre personne ; rend la réponse de l'approbation et
   * l'identifiant du lot. */
  async batch(lines: unknown[], author = this.w.operatorAdminA, approver = this.operatorAdmin2) {
    const asked = await this.request(lines, author);
    if (asked.status !== 202) throw new Error(`demande refusée : ${asked.status} ${asked.text}`);
    const id = String(asked.body.approval_request_id);
    const approved = await this.approve(id, approver);
    return { id, asked, approved };
  }

  /**
   * Nombre de requêtes SQL émises par l'API (même processus) pendant `fn` : preuve d'absence de
   * N+1. */
  async countQueries(fn: () => Promise<void>): Promise<number> {
    const proto = Client.prototype as unknown as { query: (...args: unknown[]) => unknown };
    const original = proto.query;
    let n = 0;
    proto.query = function (this: unknown, ...args: unknown[]) {
      n++;
      return original.apply(this, args);
    };
    try {
      await fn();
    } finally {
      proto.query = original;
    }
    return n;
  }

  /**
   * Lignes ajoutées à un lot exécuté par une écriture du propriétaire, triggers coupés : une par
   * bénéficiaire donné (partie existante), ou par nom de commerçant neuf (aucun lot réel n'en paie,
   * il n'est plus payable). Sert au volume, aux noms à neutraliser et au refus de l'export.
   */
  async forgeLines(
    batchId: string,
    beneficiaries: { ids?: string[]; merchants?: string[] },
  ): Promise<void> {
    await withOwner(async (db) => {
      await db.query('BEGIN');
      await db.query("SET LOCAL session_replication_role = 'replica'");
      const ids = [...(beneficiaries.ids ?? [])];
      for (const name of beneficiaries.merchants ?? []) {
        const { rows } = await db.query<{ id: string }>(
          `INSERT INTO party (id, kind, operator_id, legal_name, parent_id)
           VALUES (gen_random_uuid(), 'MERCHANT', $1, $2, $3) RETURNING id`,
          [this.w.ops.a, name, this.w.ids.organizerA],
        );
        ids.push(rows[0]!.id);
      }
      await db.query(
        `WITH model AS (
           -- La ligne de redevance (une ligne sur le compte légal resterait « légale »).
           SELECT po.* FROM payout po JOIN account a ON a.id = po.origin_account_id
            WHERE po.approval_request_id = $1 AND a.code = 'L-PLT-VERS' LIMIT 1)
         INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method, status, msisdn,
                             iban, initiated_by, approved_by, initiated_tx_id, approval_request_id,
                             origin_account_id)
         SELECT po.operator_id, po.ledger_id, np.id, po.amount, po.method, po.status, po.msisdn,
                po.iban, po.initiated_by, po.approved_by, po.initiated_tx_id, po.approval_request_id,
                po.origin_account_id
           FROM model po, unnest($2::uuid[]) np(id)`,
        [batchId, ids],
      );
      await db.query('COMMIT');
    });
  }

  /** Personne qui tient les deux rôles (organisateur A et prestataire A). */
  holdingBoth(): Promise<TestPerson> {
    return withOwner((db) =>
      this.w.idp.createPerson(db, {
        operatorId: this.w.ops.a,
        roles: [
          { role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: this.w.ids.organizerA },
          { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: this.w.ops.a },
        ],
      }),
    );
  }

  payoutsOf(batchId: string) {
    return ownerRows<{
      id: string;
      status: string;
      amount: string;
      iban: string | null;
      msisdn: string | null;
    }>(
      `SELECT id, status, amount::text, iban, msisdn FROM payout WHERE approval_request_id = $1 ORDER BY id`,
      [batchId],
    );
  }

  txCount(type: string, ledger = this.ledger): Promise<number> {
    return ownerRows<{ n: number }>(
      `SELECT count(*)::int AS n FROM journal_transaction WHERE ledger_id = $1 AND type = $2`,
      [ledger, type],
    ).then((r) => r[0]!.n);
  }

  /** Somme nulle par transaction du grand livre. */
  async unbalanced(): Promise<number> {
    const rows = await ownerRows<{ n: number }>(
      `SELECT count(*)::int AS n FROM (SELECT transaction_id FROM posting p JOIN journal_transaction t ON t.id = p.transaction_id
        WHERE t.ledger_id = $1 GROUP BY transaction_id HAVING sum(amount) <> 0) x`,
      [this.ledger],
    );
    return rows[0]!.n;
  }
}
