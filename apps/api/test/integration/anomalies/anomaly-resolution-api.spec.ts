// Demander et valider une résolution par les routes (mission AL, lot WP08 ; FR-003, FR-004,
// NFR-003 ; ADR-433 ; SPEC §3.4, §5.3, §9.6, §12.1). Les bornes de la base sont prouvées par
// `offline/anomaly-resolution.spec.ts` (WP07) ; ici : rôles, portée, réauthentification, deux
// personnes, ce qui est montré au valideur, et l'exécution unique.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { contractViolations } from '../../support/contract-schema';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import { REASON, ResolutionApiWorld } from './resolution-fixtures';

jest.setTimeout(280_000);

describe('résolution d’une anomalie par les routes (WP08)', () => {
  let w: ResolutionApiWorld;

  beforeAll(async () => {
    w = await ResolutionApiWorld.create();
    // Commission de 12 % TTC et taxe de 18 % : la vente tardive les porte, comme une vente.
    await w.force(
      `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose,
                             beneficiary_purpose, basis, rate_bps, fixed_amount, tax_code,
                             tax_inclusive, trigger, valid_from, version)
       VALUES ($1, 'PARTICIPATION', $2, 'MERCHANT', 'ORG_COM', 'SALE_AMOUNT', 1200, 0, 'VAT', true,
               'REALTIME', '2026-01-01', 1)`,
      [w.op, w.pw.pw.pos.participationId],
    );
    await w.force(
      `UPDATE jurisdiction_profile SET rules = '{"taxes": {"VAT": {"rate_bps": 1800}}}'
        WHERE id = (SELECT jurisdiction_id FROM event WHERE id = $1)`,
      [w.eventId],
    );
  });
  afterAll(async () => {
    await w?.close();
  });

  describe('les trois formes', () => {
    it('manque : demande montrée, rien d’écrit, même personne refusée, puis à deux', async () => {
      const { anomalyId } = await w.shortfall();
      expect(await w.listed(anomalyId)).toMatchObject({ resolvable: true });
      expect(await w.listed(anomalyId)).not.toHaveProperty('resolution');
      const before = await w.manualCount();

      const asked = await w.request(anomalyId);
      expect(asked.status).toBe(202);
      expect(contractViolations('ApprovalRequest', asked.body)).toEqual([]);
      expect(asked.body).toMatchObject({
        action: 'ANOMALY_RESOLUTION',
        status: 'PENDING',
        target_id: anomalyId,
        payload: { amount: 3000, debits: [{ party: 'ORGANIZER', amount: 3000 }], reason: REASON },
      });
      const id = asked.body.approval_request_id as string;
      expect(await w.manualCount()).toBe(before);
      expect(await w.listed(anomalyId)).toMatchObject({
        resolution: {
          approval_request_id: id,
          amount: 3000,
          debits: [{ party: 'ORGANIZER', amount: 3000 }],
          requested_by: w.author.userId,
          approved_by: null,
          transaction_id: null,
        },
      });

      const self = await w.approve(id, w.author);
      expect([self.status, self.body.code]).toEqual([403, 'FORBIDDEN']);
      expect((await w.requestStatus(id)).status).toBe('PENDING');

      const done = await w.approve(id);
      expect([done.status, done.body.status]).toEqual([200, 'EXECUTED']);
      const tx = done.body.executed_tx_id as string;
      expect(await w.lines(tx)).toEqual(['ORG_PERTES:3000', 'SUSPENSE:-3000']);
      expect(await w.anomaly(anomalyId)).toMatchObject({
        status: 'RESOLVED',
        resolution_tx_id: tx,
      });
      const after = await w.listed(anomalyId);
      expect(contractViolations('Anomaly', after)).toEqual([]);
      expect(after).toMatchObject({
        status: 'RESOLVED',
        resolvable: false,
        resolution: {
          approval_request_id: id,
          approved_by: w.approver.userId,
          transaction_id: tx,
        },
      });
      const [audit] = await ownerRows<{ actor_id: string; approver_id: string }>(
        `SELECT actor_id, approver_id FROM audit_log
          WHERE action = 'APPROVAL_EXECUTED' AND object_id = $1`,
        [id],
      );
      expect(audit).toEqual({ actor_id: w.approver.userId, approver_id: w.approver.userId });
    });

    it('vente tardive : portefeuille puis porteur de la perte, commission', async () => {
      const { anomalyId, m } = await w.lateSale(5000, 9000);
      const asked = await w.request(anomalyId);
      expect(asked.body).toMatchObject({
        action: 'ADJUSTMENT',
        payload: {
          amount: 9000,
          debits: [
            { party: 'WALLET', amount: 5000 },
            { party: 'ORGANIZER', amount: 4000 },
          ],
        },
      });
      const done = await w.approve(asked.body.approval_request_id as string);
      expect(done.body.status).toBe('EXECUTED');
      expect(await w.lines(done.body.executed_tx_id as string)).toEqual([
        'WALLET_PAID:5000',
        'ORG_PERTES:4000',
        'MERCHANT:-9000',
        'MERCHANT:1080',
        'ORG_COM:-915',
        'ORG_TAX:-165',
      ]);
      expect(await w.spendable(m)).toBe(0);
    });

    it('vente tardive d’un portefeuille bloqué : 0 pris au festivalier', async () => {
      const { anomalyId, m } = await w.lateSale(5000, 9000);
      await w.force(`UPDATE wallet SET status = 'BLOCKED' WHERE id = $1`, [m.walletId]);
      const asked = await w.request(anomalyId);
      expect(asked.body.payload).toMatchObject({
        debits: [
          { party: 'WALLET', amount: 0 },
          { party: 'ORGANIZER', amount: 9000 },
        ],
      });
      const done = await w.approve(asked.body.approval_request_id as string);
      expect(done.body.status).toBe('EXECUTED');
      expect((await w.listed(anomalyId)).resolution).toMatchObject({
        debits: [
          { party: 'WALLET', amount: 0 },
          { party: 'ORGANIZER', amount: 9000 },
        ],
      });
    });

    it('indemnisation : deux lignes sans commission', async () => {
      const { anomalyId, m } = await w.nonCompliant(2000);
      const done = await w.resolve(anomalyId);
      expect((done.payload as Record<string, unknown>).debits).toEqual([
        { party: 'OPERATOR', amount: 2000 },
      ]);
      expect(await w.lines(done.executed_tx_id as string)).toEqual([
        'OPE_PERTES:2000',
        'MERCHANT:-2000',
      ]);
      expect(await w.spendable(m)).toBe(20_000);
    });

    it('perte au commerçant : close sans écriture', async () => {
      const { anomalyId } = await w.nonCompliant(2000, 'MERCHANT');
      const before = await w.manualCount();
      const done = await w.resolve(anomalyId);
      expect(done.executed_tx_id).toBeNull();
      expect((done.payload as Record<string, unknown>).debits).toEqual([]);
      expect(await w.manualCount()).toBe(before);
      expect(await w.anomaly(anomalyId)).toMatchObject({
        status: 'RESOLVED',
        resolution_tx_id: null,
      });
      expect((await w.listed(anomalyId)).resolution).toMatchObject({
        amount: 2000,
        debits: [],
        transaction_id: null,
        approved_by: w.approver.userId,
      });
    });

    it('défaut du logiciel : la perte du commerçant passe au prestataire', async () => {
      const { anomalyId } = await w.nonCompliant(2000, 'MERCHANT');
      const done = await w.resolve(anomalyId, { reason: REASON, software_fault: true });
      expect(await w.lines(done.executed_tx_id as string)).toEqual([
        'OPE_PERTES:2000',
        'MERCHANT:-2000',
      ]);
    });
  });

  describe('refus de la demande', () => {
    let anomalyId: string;
    beforeAll(async () => {
      anomalyId = (await w.shortfall()).anomalyId;
    });

    it.each(['ORGANIZER_ADMIN', 'SUPERVISOR', 'CASHIER'] as const)(
      '%s : 403, rien de créé',
      async (role) => {
        const res = await w.request(anomalyId, await w.person(role));
        expect([res.status, res.body.code]).toEqual([403, 'FORBIDDEN']);
        expect(await w.requestCount(anomalyId)).toBe(0);
      },
    );

    it('autre prestataire ou anomalie inconnue : 404', async () => {
      const foreign = await w.person('OPERATOR_ADMIN', 'b');
      for (const [id, who] of [
        [anomalyId, foreign],
        [randomUUID(), w.author],
        ['pas-un-uuid', w.author],
      ] as Array<[string, TestPerson]>) {
        const res = await w.request(id, who);
        expect([res.status, res.body.code]).toEqual([404, 'NOT_FOUND']);
      }
    });

    it('connexion ancienne : 401 REAUTH_REQUIRED, avant tout effet', async () => {
      const res = await w.request(anomalyId, await w.stale(w.author));
      expect([res.status, res.body.code]).toEqual([401, 'REAUTH_REQUIRED']);
      expect(await w.requestCount(anomalyId)).toBe(0);
    });

    it.each<[string, unknown]>([
      ['montant envoyé', { reason: REASON, amount: 3000 }],
      ['partie débitée envoyée', { reason: REASON, debits: [] }],
      ['motif absent', {}],
      ['motif vide', { reason: '   ' }],
      ['motif trop long', { reason: 'x'.repeat(501) }],
      ['défaut non booléen', { reason: REASON, software_fault: 'oui' }],
      ['défaut du logiciel hors indemnisation', { reason: REASON, software_fault: true }],
    ])('%s : 422', async (_, body) => {
      const res = await w.request(anomalyId, w.author, body);
      expect([res.status, res.body.code]).toEqual([422, 'VALIDATION_FAILED']);
      expect(await w.requestCount(anomalyId)).toBe(0);
    });

    it('type non admis : 422', async () => {
      const [other] = await ownerRows<{ id: string }>(
        `SELECT id FROM anomaly WHERE operator_id = $1
            AND kind NOT IN ('OFFLINE_SHORTFALL', 'LATE_OFFLINE_SYNC',
                             'NON_COMPLIANT_OPERATION') LIMIT 1`,
        [w.op],
      );
      const id =
        other?.id ??
        (
          await (async () => {
            const made = randomUUID();
            await w.force(
              `INSERT INTO anomaly (id, operator_id, ledger_id, kind, amount)
               VALUES ($1, $2, $3, 'CASH_DIFF', 100)`,
              [made, w.op, w.pw.ledgerId],
            );
            return { id: made };
          })()
        ).id;
      const res = await w.request(id);
      expect([res.status, res.body.code]).toEqual([422, 'VALIDATION_FAILED']);
      expect(await w.listed(id)).toMatchObject({ resolvable: false });
    });

    it('demande en cours : 409 ; refusée, une nouvelle est admise ; résolue : 409', async () => {
      const fresh = (await w.shortfall()).anomalyId;
      const first = await w.requested(fresh);
      const second = await w.request(fresh);
      expect([second.status, second.body.code]).toEqual([409, 'CONFLICT_STATE']);
      const rejected = await w.call('POST', `/approval-requests/${first}/reject`, w.approver, {
        note: 'Vérification à refaire',
      });
      expect(rejected.status).toBe(200);
      await w.resolve(fresh);
      const third = await w.request(fresh);
      expect([third.status, third.body.code]).toEqual([409, 'CONFLICT_STATE']);
    });

    it('au-dessus du plafond de 50 000 XOF : refus clair, aucune demande', async () => {
      const late = await w.lateSale(5000, 50_001);
      // Contrat : `resolvable` vaut vrai si la résolution l’admet.
      expect(await w.listed(late.anomalyId)).toMatchObject({ resolvable: false });
      const res = await w.request(late.anomalyId);
      expect([res.status, res.body.code, res.body.reason]).toEqual([
        422,
        'VALIDATION_FAILED',
        'ANOMALY_SETTLEMENT_CAP',
      ]);
      expect(res.body.detail).toContain('plafond');
      // Aucun montant non lu n’est annoncé : le réglage change et peut manquer pour la devise.
      expect(res.body.detail).not.toMatch(/\d|XOF/);
      expect(await w.requestCount(late.anomalyId)).toBe(0);
    });
  });

  describe('à la validation', () => {
    it('connexion ancienne : 401, toujours PENDING ; la même clé sert après reconnexion', async () => {
      const id = await w.requested((await w.shortfall()).anomalyId);
      const key = randomUUID();
      const stale = await w.approve(id, await w.stale(w.approver), key);
      expect([stale.status, stale.body.code]).toEqual([401, 'REAUTH_REQUIRED']);
      expect((await w.requestStatus(id)).status).toBe('PENDING');
      const fresh = await w.approve(id, w.approver, key);
      expect([fresh.status, fresh.body.status]).toEqual([200, 'EXECUTED']);
    });

    it('organisateur ou caissier : ni lecture ni validation', async () => {
      const id = await w.requested((await w.shortfall()).anomalyId);
      for (const role of ['ORGANIZER_ADMIN', 'CASHIER'] as const) {
        const res = await w.approve(id, await w.person(role));
        expect(res.status).toBe(403);
      }
      const foreign = await w.approve(id, await w.person('OPERATOR_ADMIN', 'b'));
      expect(foreign.status).toBe(404);
      expect((await w.requestStatus(id)).status).toBe('PENDING');
    });

    const expectStale = async (anomalyId: string, id: string) => {
      const before = await w.manualCount();
      const done = await w.approve(id);
      expect([done.status, done.body.status]).toEqual([200, 'FAILED']);
      expect(done.body.failure_code).toBe('CONFLICT_STATE');
      expect(await w.manualCount()).toBe(before);
      expect((await w.anomaly(anomalyId)).status).toBe('OPEN');
    };

    it('solde du portefeuille changé depuis la demande : FAILED, rien d’écrit', async () => {
      const { anomalyId, m } = await w.lateSale(5000, 9000);
      const id = await w.requested(anomalyId);
      await w.force(`UPDATE wallet SET status = 'BLOCKED' WHERE id = $1`, [m.walletId]);
      await expectStale(anomalyId, id);
    });

    it('contrat changé depuis la demande : FAILED, rien d’écrit', async () => {
      const { anomalyId } = await w.shortfall();
      const id = await w.requested(anomalyId);
      const bearer = (value: string) =>
        w.force(
          `UPDATE contract SET offline_loss_bearer = $2
            WHERE id = (SELECT contract_id FROM event WHERE id = $1)`,
          [w.eventId, value],
        );
      await bearer('OPERATOR');
      try {
        await expectStale(anomalyId, id);
      } finally {
        await bearer('ORGANIZER');
      }
    });

    const cancel = async (saleTx: string) => {
      const organizer = await w.person('ORGANIZER_ADMIN');
      const asked = await w.call('POST', `/payments/${saleTx}/reversal`, organizer, {
        reason: 'CUSTOMER_CANCELLED',
        comment: 'Client parti',
      });
      expect(asked.status).toBe(202);
      const done = await w.approve(
        asked.body.approval_request_id as string,
        await w.person('ORGANIZER_ADMIN'),
      );
      expect([done.status, done.body.status]).toEqual([200, 'EXECUTED']);
    };
    const suspenseAndLoss = async () =>
      ownerRows<{ purpose: string; balance: string }>(
        `SELECT a.purpose, coalesce(sum(p.amount), 0)::text AS balance
           FROM account a LEFT JOIN posting p ON p.account_id = a.id
          WHERE a.ledger_id = $1 AND a.purpose IN ('SUSPENSE', 'ORG_PERTES')
          GROUP BY a.purpose ORDER BY a.purpose`,
        [w.pw.ledgerId],
      );

    it('manque soldé puis vente annulée : vente et résolution contre-passées', async () => {
      const before = await suspenseAndLoss();
      const { anomalyId, saleTx, m } = await w.shortfall();
      const done = await w.resolve(anomalyId);
      await cancel(saleTx);
      expect(await suspenseAndLoss()).toEqual(before);
      expect(await w.spendable(m)).toBe(6000);
      const [mirror] = await ownerRows<{ n: number }>(
        'SELECT count(*)::int AS n FROM journal_transaction WHERE reverses_id = $1',
        [done.executed_tx_id],
      );
      expect(mirror!.n).toBe(1);
    });

    // L'annulation à deux du back-office ne réduit pas l'anomalie ouverte (défaut antérieur à AL,
    // consigné) : le reste dû n'est plus en attente, la base refuse dans les deux cas.
    it('vente annulée entre la demande et la validation : FAILED, rien d’écrit', async () => {
      const { anomalyId, saleTx } = await w.shortfall();
      const id = await w.requested(anomalyId);
      await cancel(saleTx);
      const before = await w.manualCount();
      const done = await w.approve(id);
      expect([done.status, done.body.status]).toEqual([200, 'FAILED']);
      expect(await w.manualCount()).toBe(before);
      expect((await w.anomaly(anomalyId)).resolution_tx_id).toBeNull();
    });
  });

  describe('exécution unique et verrous', () => {
    it('20 demandes simultanées : une seule en attente', async () => {
      const { anomalyId } = await w.shortfall();
      const all = await Promise.all(Array.from({ length: 20 }, () => w.request(anomalyId)));
      expect(all.map((r) => r.status).sort()).toEqual([202, ...Array<number>(19).fill(409)]);
      expect(await w.requestCount(anomalyId)).toBe(1);
    });

    it('20 validations simultanées de la même demande : une écriture', async () => {
      const { anomalyId } = await w.shortfall();
      const id = await w.requested(anomalyId);
      const before = await w.manualCount();
      const all = await Promise.all(Array.from({ length: 20 }, () => w.approve(id)));
      expect(all.filter((r) => r.status === 200 && r.body.status === 'EXECUTED')).toHaveLength(1);
      expect(all.filter((r) => r.status === 409)).toHaveLength(19);
      expect(await w.manualCount()).toBe(before + 1);
    });

    // Vingt ventes tardives d'un portefeuille qui n'en couvre que dix : chaque demande annonce une
    // part de 1 000 au portefeuille. Sans verrou des soldes au plan, des validations lisent un
    // solde périmé et échouent autrement que par « montants changés ».
    it('20 validations simultanées sur le même portefeuille : solde relu sous verrou', async () => {
      const late = await w.lateSales(10_000, Array<number>(20).fill(1000));
      const ids: string[] = [];
      for (const anomalyId of late.anomalyIds) ids.push(await w.requested(anomalyId));
      const all = await Promise.all(ids.map((id) => w.approve(id)));
      expect(all.map((r) => r.status)).toEqual(Array<number>(20).fill(200));
      const failed = all.filter((r) => r.body.status === 'FAILED');
      expect(failed).toHaveLength(10);
      expect(new Set(failed.map((r) => r.body.failure_reason))).toEqual(
        new Set([expect.stringContaining('changé depuis la demande')]),
      );
      expect(await w.spendable(late.m)).toBe(0);
    });
  });
});
