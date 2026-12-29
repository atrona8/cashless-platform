// Du versement unique à la clôture (mission AL, lot WP08, T038 ; SPEC §9.6, §11.4, §12.1 ; ADR-444) :
// vente tardive ou indemnisation réglée avant ou après le versement, puis clôture de l'événement.
// Fermeture, versements et résolution passent par les routes ; le statut SETTLING, la date de fin et
// la règle de commission sont posés par le montage.
import 'reflect-metadata';
import type { TestingModule } from '@nestjs/testing';
import {
  PAYOUT_DUE_INTERVAL_MS,
  PayoutDueWorker,
} from '../../../src/processes/controls/payout-due.worker';
import { COMPENSATION_LABEL } from '../../../src/statements/party-statement.service';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import { startMaintenance, useMaintenanceEnv } from '../controls/ops-harness';
import { REASON, ResolutionApiWorld } from './resolution-fixtures';

jest.setTimeout(280_000);

const STEPS = [
  'BREAKAGE',
  'DEPOSIT_FORFEIT',
  'PROMO_EXPIRY',
  'PITCH_FEES',
  'OPERATOR_FEE',
  'PLATFORM_FEE',
];

describe('résolution, versement unique puis clôture (WP08, T038, ADR-444)', () => {
  let w: ResolutionApiWorld;
  let maintenance: TestingModule;
  let restoreEnv: () => void;
  let platform1: TestPerson;
  let platform2: TestPerson;
  let passes = 0;

  beforeEach(async () => {
    w = await ResolutionApiWorld.create();
    platform1 = w.pw.pw.w.platformAdmin;
    platform2 = await withOwner((db) =>
      w.pw.pw.w.idp.createPerson(db, {
        operatorId: null,
        roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
      }),
    );
    await w.force(`UPDATE event SET ends_at = now() - interval '30 days' WHERE id = $1`, [
      w.eventId,
    ]);
    restoreEnv = useMaintenanceEnv();
    maintenance = await startMaintenance();
  });
  afterEach(async () => {
    await maintenance?.close();
    restoreEnv?.();
    await w?.close();
  });

  const ok = async (res: Promise<{ status: number; text: string; body: unknown }>) => {
    const done = await res;
    if (done.status !== 200) throw new Error(`${done.status} ${done.text}`);
    return done.body as Record<string, unknown>;
  };

  /** Commission de 12 % TTC, taxe de 18 % : la compensation doit les reprendre aussi. */
  async function commission(rate = 1200, fixed = 0): Promise<void> {
    await w.force(
      `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose,
                             beneficiary_purpose, basis, rate_bps, fixed_amount, tax_code,
                             tax_inclusive, trigger, valid_from, version)
       VALUES ($1, 'PARTICIPATION', $2, 'MERCHANT', 'ORG_COM', 'SALE_AMOUNT', $3, $4, 'VAT', true,
               'REALTIME', '2026-01-01', 1)`,
      [w.op, w.pw.pw.pos.participationId, rate, fixed],
    );
    await w.force(
      `UPDATE jurisdiction_profile SET rules = '{"taxes": {"VAT": {"rate_bps": 1800}}}'
        WHERE id = (SELECT jurisdiction_id FROM event WHERE id = $1)`,
      [w.eventId],
    );
  }

  /** Une vente écrite à temps (commerçant à payer), puis une vente arrivée après l'échéance. */
  async function scene(funds = 5000, amount = 9000) {
    const sold = await w.terminalAndMedia(3000);
    await w.submit(sold.t, [w.pw.sale(sold.t, sold.m, 3000, sold.version)]);
    return w.lateSale(funds, amount, true);
  }

  async function closingSteps(skip: string[] = []): Promise<void> {
    await w.force(`UPDATE ledger SET status = 'CLOSING' WHERE id = $1`, [w.pw.ledgerId]);
    await w.eventStatus('SETTLING');
    const base = `/operators/${w.op}/events/${w.eventId}/closing-steps`;
    for (const step of STEPS) {
      if (!skip.includes(step)) {
        await ok(w.call('POST', `${base}/${step}`, w.author));
        continue;
      }
      // Étape tenue pour faite sans écriture : le portefeuille garde son solde.
      await w.force(
        `INSERT INTO closing_step (operator_id, event_id, step, status, done_by)
         VALUES ($1, $2, $3, 'NOT_APPLICABLE', $4)`,
        [w.op, w.eventId, step, w.author.userId],
      );
    }
  }

  /** Passage du travail planifié ; rend le versement à valider, s'il y en a un. */
  async function prepare(): Promise<{ payout_id: string; amount: number } | undefined> {
    passes += 1;
    await maintenance
      .get(PayoutDueWorker, { strict: false })
      .runOnce(Date.now() + passes * (PAYOUT_DUE_INTERVAL_MS + 1));
    const listed = await ok(
      w.call('GET', `/ledgers/${w.pw.ledgerId}/payouts?status=PREPARED`, platform1),
    );
    return (listed.data as { payout_id: string; amount: number }[])[0];
  }

  const validate = (id: string) => ok(w.call('POST', `/payouts/${id}/validation`, platform1));

  async function settle(id: string, outcome: 'CONFIRMED' | 'FAILED'): Promise<void> {
    const entry = await ok(
      w.call('POST', `/payouts/${id}/confirm`, platform1, {
        outcome,
        ...(outcome === 'CONFIRMED'
          ? { external_reference: `VIR-${passes}` }
          : { failure_reason: 'Compte fermé' }),
      }),
    );
    await ok(
      w.call('POST', `/payouts/${id}/result-validation`, platform2, {
        result_entry_no: Number(entry.result_entry_no),
      }),
    );
  }

  /** Prépare, valide, saisit et valide le résultat ; montant versé, ou 0. */
  async function payOperator(): Promise<number> {
    const prepared = await prepare();
    if (!prepared) return 0;
    await validate(prepared.payout_id);
    await settle(prepared.payout_id, 'CONFIRMED');
    return prepared.amount;
  }

  /** Droits non nuls du grand livre, par fonction de compte (crédit positif). */
  const claims = async (): Promise<Record<string, number>> => {
    const rows = await ownerRows<{ purpose: string; c: string }>(
      `SELECT a.purpose, (-sum(p.amount))::text AS c FROM posting p
         JOIN account a ON a.id = p.account_id
        WHERE a.ledger_id = $1 AND a.family = 'CLAIM' AND a.owner_party_id IS NOT NULL
        GROUP BY a.purpose HAVING sum(p.amount) <> 0`,
      [w.pw.ledgerId],
    );
    return Object.fromEntries(rows.map((r) => [r.purpose, Number(r.c)]));
  };

  const compensations = () =>
    ownerRows<{ transaction_id: string; payout_id: string; merchant_amount: string }>(
      `SELECT c.transaction_id, c.payout_id, c.merchant_amount::text
         FROM anomaly_resolution_compensation c WHERE c.ledger_id = $1`,
      [w.pw.ledgerId],
    );

  const close = () =>
    withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.op]);
      await db.query('SELECT set_event_status($1, $2, $3)', [w.eventId, 'CLOSED', w.author.userId]);
    });

  const statementPath = async (kind: 'MERCHANT' | 'ORGANIZER' | 'OPERATOR') => {
    const [row] = await ownerRows<{ merchant_id: string }>(
      `SELECT mp.merchant_id FROM merchant_participation mp WHERE mp.id = $1`,
      [w.pw.pw.pos.participationId],
    );
    const party = {
      MERCHANT: row!.merchant_id,
      ORGANIZER: w.pw.pw.w.ids.organizerA,
      OPERATOR: w.op,
    };
    return (
      `/operators/${w.op}/events/${w.eventId}/statements/${kind}?party_id=${party[kind]}` +
      '&limit=200'
    );
  };

  const statement = async (kind: 'MERCHANT' | 'ORGANIZER' | 'OPERATOR') => {
    const res = await ok(w.call('GET', await statementPath(kind), w.author));
    return res.data as { transaction_id: string; label: string; amount: number }[];
  };

  const statementCsv = async (kind: 'MERCHANT' | 'ORGANIZER' | 'OPERATOR') => {
    const res = await w.call('GET', `${await statementPath(kind)}&format=csv`, w.author);
    expect(res.status).toBe(200);
    return res.text;
  };

  /** Lignes d'un relevé nées de la compensation écrite. */
  const compensationLines = async (kind: 'MERCHANT' | 'ORGANIZER' | 'OPERATOR') => {
    const ids = (await compensations()).map((c) => c.transaction_id);
    return (await statement(kind)).filter((l) => ids.includes(l.transaction_id));
  };

  it('résolue avant la préparation : comprise dans le versement, aucune compensation', async () => {
    const late = await scene();
    await w.resolve(late.anomalyId);
    await closingSteps();
    expect(await payOperator()).toBeGreaterThan(0);
    expect(await claims()).toEqual({});
    expect(await compensations()).toEqual([]);
    await close();
  });

  it('versement préparé (PREPARED) : compris à la validation, aucune compensation', async () => {
    const late = await scene();
    await closingSteps();
    const prepared = await prepare();
    await w.resolve(late.anomalyId);
    expect(await compensations()).toEqual([]);
    await validate(prepared!.payout_id);
    await settle(prepared!.payout_id, 'CONFIRMED');
    expect(await claims()).toEqual({});
    await close();
  });

  it('versement bloqué (BLOCKED) : aucune compensation, compris après le déblocage', async () => {
    const late = await scene();
    await closingSteps();
    const { payout_id: id } = (await prepare())!;
    await ok(w.call('POST', `/payouts/${id}/block`, platform1, { reason: 'Vérification' }));
    await w.resolve(late.anomalyId);
    expect(await compensations()).toEqual([]);
    await ok(w.call('POST', `/payouts/${id}/unblock`, platform1));
    await validate(id);
    await settle(id, 'CONFIRMED');
    expect(await claims()).toEqual({});
    await close();
  });

  it('versement confirmé : compensation à somme nulle, justificatif, puis CLOSED', async () => {
    await commission();
    const late = await scene();
    await closingSteps();
    const first = await prepare();
    await validate(first!.payout_id);
    await settle(first!.payout_id, 'CONFIRMED');
    expect(await claims()).toEqual({});

    await w.resolve(late.anomalyId);
    expect(await claims()).toEqual({});
    const [comp, ...rest] = await compensations();
    expect(rest).toEqual([]);
    // 9 000 moins 12 % de commission : ce que le prestataire paie hors du système.
    expect(comp).toMatchObject({ payout_id: first!.payout_id, merchant_amount: '7920' });
    const [written] = await ownerRows<{ tx: string }>(
      `SELECT transaction_id AS tx FROM anomaly_resolution WHERE anomaly_id = $1`,
      [late.anomalyId],
    );
    const mirror = (await w.lines(written!.tx)).map((l) => {
      const [purpose, amount] = l.split(':');
      return `${purpose}:${-Number(amount)}`;
    });
    expect(await w.lines(comp!.transaction_id)).toEqual(mirror);
    expect(mirror).toEqual([
      'ORG_PERTES:-9000',
      'MERCHANT:9000',
      'MERCHANT:-1080',
      'ORG_COM:915',
      'ORG_TAX:165',
    ]);

    const justified = (await statement('MERCHANT')).filter((l) => l.label === COMPENSATION_LABEL);
    expect(justified.map((l) => l.amount)).toEqual([-9000, 1080]);
    // Les autres parties gardent leur catégorie, sans ordre de paiement.
    const organizer = await compensationLines('ORGANIZER');
    expect(organizer.map((l) => [l.label.split(' — ')[0], l.amount])).toEqual([
      ['Pertes (compensation, sans ordre de paiement)', 9000],
      ['Commissions (compensation, sans ordre de paiement)', -915],
      ['Taxe collectée (compensation, sans ordre de paiement)', -165],
    ]);
    const csv = await statementCsv('ORGANIZER');
    expect(csv).toContain('Commissions (compensation, sans ordre de paiement)');
    expect(csv).not.toContain('à payer');
    expect(await statementCsv('MERCHANT')).toContain(COMPENSATION_LABEL);
    expect(await payOperator()).toBe(0);
    await close();
  });

  it('virement en cours (INITIATED) puis échoué : compensée une fois, versement refait, CLOSED', async () => {
    const late = await scene();
    await closingSteps();
    const first = (await prepare())!;
    await validate(first.payout_id);
    await w.resolve(late.anomalyId);
    expect(await compensations()).toMatchObject([
      { payout_id: first.payout_id, merchant_amount: '9000' },
    ]);
    await settle(first.payout_id, 'FAILED');
    // Le versement refait porte le montant recrédité, rien de la résolution compensée.
    expect(await payOperator()).toBe(first.amount);
    expect(await claims()).toEqual({});
    expect(await compensations()).toHaveLength(1);
    await close();
  });

  it('virement échoué avant la résolution : le versement refait la comprend', async () => {
    const late = await scene();
    await closingSteps();
    const first = (await prepare())!;
    await validate(first.payout_id);
    await settle(first.payout_id, 'FAILED');
    await w.resolve(late.anomalyId);
    expect(await compensations()).toEqual([]);
    expect(await payOperator()).toBe(first.amount);
    expect(await claims()).toEqual({});
    await close();
  });

  it('portefeuille resté crédité : aucune compensation, versement complémentaire, CLOSED', async () => {
    const late = await scene(5000, 9000);
    await closingSteps(['BREAKAGE']);
    expect(await payOperator()).toBeGreaterThan(0);
    await w.resolve(late.anomalyId);
    expect(await compensations()).toEqual([]);
    // 5 000 pris au portefeuille restent dus : versés, avec les droits de la résolution.
    expect(await payOperator()).toBe(5000);
    expect(await claims()).toEqual({});
    await close();
  });

  it('droit encore à verser : une résolution à somme nulle n’est pas compensée', async () => {
    const sold = await w.terminalAndMedia(3000);
    await w.submit(sold.t, [w.pw.sale(sold.t, sold.m, 3000, sold.version)]);
    // La première prend les 5 000 du portefeuille ; la seconde, plus rien que des droits.
    const late = await w.lateSales(5000, [9000, 2000], true);
    await closingSteps(['BREAKAGE']);
    expect(await payOperator()).toBeGreaterThan(0);
    await w.resolve(late.anomalyIds[0]!);
    await w.resolve(late.anomalyIds[1]!);
    expect(await compensations()).toEqual([]);
    // 9 000 + 2 000 au commerçant, moins 4 000 + 2 000 de pertes : la part prise au portefeuille.
    expect(await payOperator()).toBe(5000);
    expect(await claims()).toEqual({});
    await close();
  });

  it.each([
    [
      'net nul (commission égale à la vente)',
      10_000,
      0,
      '0',
      [-9000, 9000],
      'Compensation après versement, rien à payer',
    ],
    [
      'net négatif (commission fixe supérieure à la vente)',
      0,
      12_000,
      '-3000',
      [-9000, 12_000],
      'Compensation après versement, net dû par le commerçant hors système',
    ],
  ])(
    'compensation au %s : écrite, justifiée, CLOSED',
    async (_label, rate, fixed, net, amounts, label) => {
      const late = await scene();
      await closingSteps();
      await payOperator();
      await commission(rate, fixed);
      const res = await w.resolve(late.anomalyId);
      expect(res.status).toBe('EXECUTED');
      expect(await claims()).toEqual({});
      expect(await compensations()).toMatchObject([{ merchant_amount: net }]);
      const merchant = await compensationLines('MERCHANT');
      expect(merchant.map((l) => [l.label, l.amount])).toEqual(amounts.map((a) => [label, a]));
      const csv = await statementCsv('MERCHANT');
      expect(csv).toContain(label);
      expect(csv).not.toContain('à payer hors système');
      expect(await payOperator()).toBe(0);
      await close();
    },
  );

  it('somme non nulle et droit à verser négatif : aucune compensation', async () => {
    const late = await scene(5000, 9000);
    await closingSteps(['BREAKAGE']);
    await payOperator();
    // Dette posée par le montage, plus grande que la part restée due : rien à verser.
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.op]);
      await db.query(
        `SELECT post_transaction($1, 'CHARGEBACK', 'montage:dette', clock_timestamp(), 'BACKOFFICE',
                  jsonb_build_array(
                    jsonb_build_object('account_id', o.id, 'amount', 6000),
                    jsonb_build_object('account_id', s.id, 'amount', -6000)),
                  $2, NULL, $3, $4)
           FROM account o, account s
          WHERE o.ledger_id = $1 AND o.purpose = 'ORG_PERTES'
            AND s.ledger_id = $1 AND s.purpose = 'SUSPENSE'`,
        [w.pw.ledgerId, w.eventId, w.author.userId, w.approver.userId],
      );
    });
    const res = await w.resolve(late.anomalyId);
    expect(res.status).toBe('EXECUTED');
    expect(await compensations()).toEqual([]);
    expect((await claims()).MERCHANT).toBe(9000);
  });

  // OP-N418 (accepté par le porteur) : rien à verser au prestataire, donc aucun versement, donc
  // aucune compensation (« jamais avant le versement ») et l'événement reste en SETTLING.
  it('événement sans rien à verser : ni versement ni compensation, CL019 (OP-N418)', async () => {
    const late = await w.lateSale(5000, 9000, true);
    await w.force(`UPDATE wallet SET status = 'BLOCKED' WHERE id = $1`, [late.m.walletId]);
    await closingSteps(['BREAKAGE']);
    expect(await payOperator()).toBe(0);
    await w.resolve(late.anomalyId);
    expect(await compensations()).toEqual([]);
    expect((await claims()).MERCHANT).toBe(9000);
    await expect(close()).rejects.toMatchObject({ code: 'CL019' });
  });

  it('une seule compensation par résolution, même rejouée en base', async () => {
    const late = await scene();
    await closingSteps();
    await payOperator();
    await w.resolve(late.anomalyId);
    const replay = withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.op]);
      await db.query(
        `SELECT compensate_resolution(id) FROM anomaly_resolution WHERE anomaly_id = $1`,
        [late.anomalyId],
      );
    });
    await expect(replay).rejects.toMatchObject({ code: 'CL163' });
    expect(await compensations()).toHaveLength(1);
    expect(await claims()).toEqual({});
  });

  it('validation du versement en cours : la résolution attend, puis compense', async () => {
    const late = await scene();
    await closingSteps();
    const { payout_id: id } = (await prepare())!;
    const request = await w.requested(late.anomalyId);
    let settled = false;
    let approval: Promise<{ status: number; body: { status?: string } }> | undefined;
    await withOwner(async (db) => {
      await db.query('BEGIN');
      await db.query(`SELECT set_config('app.operator_id', $1, true)`, [w.op]);
      // Verrou que validate_payout prend avant de lire le justificatif.
      await db.query(`SELECT pg_advisory_xact_lock(hashtextextended('payout-prepare:' || $1, 0))`, [
        w.pw.ledgerId,
      ]);
      approval = w.approve(request).then((res) => {
        settled = true;
        return res;
      });
      const until = Date.now() + 15_000;
      while (!settled && Date.now() < until) {
        const { rowCount } = await db.query(
          `SELECT 1 FROM pg_locks l JOIN pg_database d ON d.oid = l.database
            WHERE d.datname = current_database() AND l.locktype = 'advisory' AND NOT l.granted`,
        );
        if (rowCount) break;
      }
      expect(settled).toBe(false);
      await db.query('SELECT validate_payout($1, $2)', [id, platform1.userId]);
      await db.query('COMMIT');
    });
    const res = await approval!;
    expect([res.status, res.body.status]).toEqual([200, 'EXECUTED']);
    expect(await compensations()).toMatchObject([{ payout_id: id }]);
    expect(await claims()).toEqual({});
  });

  /** Une vente payée à temps et une vente refusée (non conforme), versement unique confirmé. */
  async function refusedAfterPayout(providedBy?: 'MERCHANT' | 'ORGANIZER') {
    const sold = await w.terminalAndMedia(3000);
    await w.submit(sold.t, [w.pw.sale(sold.t, sold.m, 3000, sold.version)]);
    const refused = await w.nonCompliant(2000, providedBy);
    await closingSteps();
    expect(await payOperator()).toBeGreaterThan(0);
    return refused;
  }

  it.each([
    ['organisateur', 'ORGANIZER', false, 'ORG_PERTES'],
    ['prestataire', undefined, false, 'OPE_PERTES'],
    ['défaut du logiciel', 'MERCHANT', true, 'OPE_PERTES'],
  ] as const)(
    'indemnisation après le versement (%s) : compensée, justifiée, CLOSED',
    async (_label, providedBy, softwareFault, loss) => {
      const refused = await refusedAfterPayout(providedBy);
      await w.resolve(refused.anomalyId, { reason: REASON, software_fault: softwareFault });
      expect(await claims()).toEqual({});
      const [comp, ...rest] = await compensations();
      expect(rest).toEqual([]);
      expect(comp!.merchant_amount).toBe('2000');
      expect(await w.lines(comp!.transaction_id)).toEqual([`${loss}:-2000`, 'MERCHANT:2000']);
      const justified = (await statement('MERCHANT')).filter((l) => l.label === COMPENSATION_LABEL);
      expect(justified.map((l) => l.amount)).toEqual([-2000]);
      const bearer = await compensationLines(loss === 'ORG_PERTES' ? 'ORGANIZER' : 'OPERATOR');
      expect(bearer.map((l) => [l.label.split(' — ')[0], l.amount])).toEqual([
        [
          `${loss === 'ORG_PERTES' ? 'Pertes' : 'Autres mouvements'} ` +
            '(compensation, sans ordre de paiement)',
          2000,
        ],
      ]);
      expect(await payOperator()).toBe(0);
      await close();
    },
  );

  it('indemnisation au commerçant sans défaut : aucune écriture, aucune compensation', async () => {
    const refused = await refusedAfterPayout('MERCHANT');
    await w.resolve(refused.anomalyId);
    expect(await compensations()).toEqual([]);
    expect(await claims()).toEqual({});
    await close();
  });

  const transactions = () =>
    ownerRows<{ id: string }>(`SELECT id FROM journal_transaction WHERE ledger_id = $1`, [
      w.pw.ledgerId,
    ]).then((rows) => rows.map((r) => r.id).sort());

  // OP-N419 (décision du porteur) : l’annulation d’une vente tardive déjà réglée reste refusée.
  it('annulation hors ligne arrivée après : refusée, rien d’écrit, CLOSED', async () => {
    const late = await scene();
    await closingSteps();
    await payOperator();
    await w.resolve(late.anomalyId);
    const before = await transactions();
    const [result] = await w.submit(late.t, [
      {
        type: 'REVERSAL',
        occurred_at: new Date().toISOString(),
        reverses_seq: 1,
        snapshot_version: late.version,
        vendor_session_id: late.t.sessionId,
        config_id: late.t.configId,
        online_status: 'NOT_ATTEMPTED',
      },
    ]);
    expect(result).toMatchObject({ status: 'REJECTED' });
    expect(await transactions()).toEqual(before);
    expect(await compensations()).toHaveLength(1);
    expect(await claims()).toEqual({});
    await close();
  });

  // OP-N419 (décision du porteur) : refusée aussi au back-office.
  it('contre-passation au back-office : ni la vente réglée ni la compensation, CLOSED', async () => {
    const late = await scene();
    await closingSteps();
    await payOperator();
    await w.resolve(late.anomalyId);
    const [comp] = await compensations();
    const [written] = await ownerRows<{ tx: string }>(
      `SELECT transaction_id AS tx FROM anomaly_resolution WHERE anomaly_id = $1`,
      [late.anomalyId],
    );
    const before = await transactions();
    const supervisor = await w.person('SUPERVISOR');
    for (const tx of [written!.tx, comp!.transaction_id]) {
      const res = await w.call('POST', `/payments/${tx}/reversal`, supervisor, {
        reason: 'INPUT_ERROR',
      });
      expect([res.status, res.body.code]).toEqual([404, 'NOT_FOUND']);
      // La base refuse aussi, sans passer par la route.
      const direct = withOwner(async (db) => {
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.op]);
        await db.query(
          `SELECT post_transaction(t.ledger_id, 'REVERSAL', 'montage:' || t.id, clock_timestamp(),
                    'BACKOFFICE',
                    (SELECT jsonb_agg(jsonb_build_object('account_id', p.account_id,
                                                         'amount', -p.amount))
                       FROM posting p WHERE p.transaction_id = t.id),
                    t.event_id, t.id, $2, $3)
             FROM journal_transaction t WHERE t.id = $1`,
          [tx, w.author.userId, w.approver.userId],
        );
      });
      await expect(direct).rejects.toMatchObject({ code: 'CL001' });
    }
    expect(await transactions()).toEqual(before);
    expect(await claims()).toEqual({});
    await close();
  });
});
