// Intégration (mission J, WP07 ; FR-007, SC-004) : en modèle PLATFORM, les droits des commerçants,
// de l'organisateur et du prestataire forment UN droit du prestataire, payé en un seul versement ;
// la plateforme garde le sien. Le justificatif liste chaque droit soldé.
// Le versement unique est préparé par le système, validé par la plateforme, et son résultat saisi
// puis validé par deux personnes (ADR-397, ADR-418 ; ADR-411) : plus aucune demande du prestataire.
// Toute action passe par la ROUTE ; les droits sont amorcés par des ajustements à deux personnes et
// la préparation est celle de la base (amorçage seulement).
import { randomUUID } from 'node:crypto';
import { addPspAccount } from '../../support/conforming-ledger';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import { send, type TerminalResponse } from '../../support/test-terminal';
import { PlatformWorld, settleEvent } from './platform-fixtures';

jest.setTimeout(240_000);

const MSISDN = '+221770000001';

describe('versement unique au prestataire (modèle PLATFORM)', () => {
  let x: PlatformWorld;
  let operatorB: TestPerson;
  let operator2: TestPerson;
  let platform2: TestPerson;
  let fundSeq = 0;
  let ledger = '';

  beforeAll(async () => {
    x = await PlatformWorld.create();
    ledger = x.p.ledgerId;
    const { w } = x;
    await withOwner(async (db) => {
      const person = (operatorId: string) =>
        w.idp.createPerson(db, {
          operatorId,
          roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: operatorId }],
        });
      operator2 = await person(w.ops.a);
      operatorB = await person(w.ops.b);
      platform2 = await w.idp.createPerson(db, {
        operatorId: null,
        roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
      });
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
      // Compte d'argent de sortie du moyen Wave, tenu par la plateforme.
      await addPspAccount(db, ledger, 'WAVE');
    });
    await settleEvent(w.ops.a, x.p.eventId, w.operatorAdminA.userId);
    await fund('A-BANQUE', -100_000);
  });
  afterAll(async () => {
    await x.close();
  });

  const bo = (
    method: 'GET' | 'POST',
    path: string,
    who: TestPerson,
    body?: unknown,
  ): Promise<TerminalResponse> =>
    send(
      {
        url: new URL(`${x.pw.sw.api.baseUrl}${path}`),
        method,
        headers: {
          authorization: `Bearer ${who.token}`,
          ...(method === 'POST'
            ? { 'content-type': 'application/json', 'idempotency-key': randomUUID() }
            : {}),
        },
        body: method === 'POST' ? JSON.stringify(body ?? {}) : '',
        cert: null,
        key: null,
      },
      x.pw.sw.api.tls.serverCaPem,
    );

  /** Droit net d'un compte, amorcé par un ajustement à deux personnes (négatif : débit du compte de droits). */
  async function fund(code: string, amount: number, lg = ledger): Promise<void> {
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [x.w.ops.a]);
      await db.query(
        `SELECT post_transaction($1, 'ADJUSTMENT', $2, clock_timestamp(), 'BACKOFFICE', jsonb_build_array(
           jsonb_build_object('account_id', (SELECT id FROM account WHERE ledger_id = $1 AND code = 'S-ATTENTE'), 'amount', $4::bigint),
           jsonb_build_object('account_id', (SELECT id FROM account WHERE ledger_id = $1 AND code = $3), 'amount', -$4::bigint)),
           NULL, NULL, $5, $6)`,
        [
          lg,
          `test-fund:${fundSeq++}:${randomUUID()}`,
          code,
          amount,
          x.w.operatorAdminA.userId,
          x.w.organizerAdminA.userId,
        ],
      );
    });
  }

  /** Commerçant neuf participant à l'événement donné, avec `claim` de droit net. */
  async function merchant(eventId: string, lg: string, claim: number) {
    const partyId = randomUUID();
    const participationId = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, parent_id)
         VALUES ($1, 'MERCHANT', $2, $3, $4)`,
        [partyId, x.w.ops.a, `Stand ${partyId.slice(0, 8)}`, x.w.ids.organizerA],
      );
      await db.query(
        `INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
         VALUES ($1, $2, $3, $4, 'EXTERNAL', $4)`,
        [participationId, x.w.ops.a, eventId, partyId],
      );
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [x.w.ops.a]);
      await db.query('SELECT open_participation_account($1)', [participationId]);
    });
    if (claim !== 0) await fund(`L-MCH-${participationId}`, claim, lg);
    return { partyId, participationId, code: `L-MCH-${participationId}` };
  }

  const line = (beneficiary: string, amount: number) => ({
    beneficiary_party_id: beneficiary,
    amount,
    currency: 'XOF',
    method: 'WAVE',
    msisdn: MSISDN,
  });

  const request = (lines: unknown[]) =>
    bo('POST', `/ledgers/${ledger}/payout-batches/approval-requests`, x.w.operatorAdminA, {
      lines,
    });

  const entitlements = async (lg = ledger) => {
    const res = await bo('GET', `/ledgers/${lg}/payout-entitlements`, x.w.operatorAdminA);
    expect(res.status).toBe(200);
    return res.body.data as Array<{
      party_id: string;
      party_kind: string;
      net_claim: number;
      pending_payouts: number;
      available: number;
    }>;
  };

  /** Droits nets non nuls des parties autres que la plateforme (vue `party_position`). */
  const openClaims = (lg = ledger) =>
    ownerRows<{ n: string }>(
      `SELECT count(*)::text AS n FROM party_position pp JOIN party p ON p.id = pp.owner_party_id
        WHERE pp.ledger_id = $1 AND p.kind <> 'PLATFORM' AND pp.net_claim <> 0`,
      [lg],
    ).then((rows) => Number(rows[0]!.n));

  const payoutOf = (batchId: string) =>
    ownerRows<{ id: string; status: string; amount: string; beneficiary_id: string }>(
      `SELECT id, status, amount::text, beneficiary_id FROM payout WHERE approval_request_id = $1`,
      [batchId],
    );

  /** Préparation par la base ; identifiant du versement préparé, ou `undefined`. */
  async function prepare(): Promise<string | undefined> {
    await ownerRows('SELECT ops_prepare_due_payouts(clock_timestamp())');
    const rows = await ownerRows<{ id: string }>(
      `SELECT id FROM payout WHERE ledger_id = $1 AND status = 'PREPARED'`,
      [ledger],
    );
    return rows[0]?.id;
  }

  /** Validation, saisie puis validation du résultat par la plateforme. */
  async function pay(id: string, reference: string): Promise<void> {
    const validated = await bo('POST', `/payouts/${id}/validation`, x.w.platformAdmin);
    expect(validated.status).toBe(200);
    const entered = await bo('POST', `/payouts/${id}/confirm`, x.w.platformAdmin, {
      outcome: 'CONFIRMED',
      external_reference: reference,
    });
    expect(entered.status).toBe(200);
    const done = await bo('POST', `/payouts/${id}/result-validation`, platform2, {
      result_entry_no: entered.body.result_entry_no,
    });
    expect(done.status).toBe(200);
    expect(done.body.status).toBe('CONFIRMED');
  }

  let m1: Awaited<ReturnType<typeof merchant>>;
  let m2: Awaited<ReturnType<typeof merchant>>;
  let payoutId = '';

  it('1. droits : un droit prestataire = somme des trois parties ; la plateforme à part', async () => {
    m1 = await merchant(x.p.eventId, ledger, 12_000);
    m2 = await merchant(x.p.eventId, ledger, 8_000);
    await fund('L-ORG-COM', 5_000);
    await fund('L-OPE-FRAIS', 1_500);
    await fund('L-PLT-REDEV', 900);
    const rights = await entitlements();
    expect(rights.map((r) => r.party_kind).sort()).toEqual(['OPERATOR', 'PLATFORM']);
    const operator = rights.find((r) => r.party_kind === 'OPERATOR')!;
    expect(operator).toMatchObject({
      party_id: x.w.ops.a,
      net_claim: 26_500,
      pending_payouts: 0,
      available: 26_500,
    });
    expect(rights.find((r) => r.party_kind === 'PLATFORM')).toMatchObject({
      party_id: x.p.platformPartyId,
      available: 900,
    });
  });

  it('2. aucune demande du prestataire ; le versement préparé solde les droits', async () => {
    const merchantRes = await request([line(m1.partyId, 12_000)]);
    expect(merchantRes.status).toBe(422);
    const organizerRes = await request([line(x.w.ids.organizerA, 5_000)]);
    expect(organizerRes.status).toBe(422);
    const otherOperator = await request([line(x.w.ops.b, 26_500)]);
    expect(otherOperator.status).toBe(422);
    const own = await request([line(x.w.ops.a, 26_500)]);
    expect([own.status, own.body.code]).toEqual([409, 'PAYOUT_TRANSITION_REFUSED']);
    payoutId = (await prepare())!;
    const [payout] = await ownerRows<{ amount: string; beneficiary_id: string }>(
      'SELECT amount::text, beneficiary_id FROM payout WHERE id = $1',
      [payoutId],
    );
    expect(payout).toEqual({ amount: '26500', beneficiary_id: x.w.ops.a });
    await pay(payoutId, 'VIR-PLT-1');
    // Après confirmation (settle_payout), tous les droits regroupés sont à 0 ; celui de la plateforme reste.
    expect(await openClaims()).toBe(0);
    expect((await entitlements()).find((r) => r.party_kind === 'PLATFORM')!.available).toBe(900);
  });

  it('3. justificatif : une ligne par droit soldé, total = versement', async () => {
    const res = await bo(
      'GET',
      `/ledgers/${ledger}/operator-payout-justification?payout_id=${payoutId}`,
      x.w.operatorAdminA,
    );
    expect(res.status).toBe(200);
    expect(res.body.payout_id).toBe(payoutId);
    expect(res.body.total).toBe(26_500);
    const lines = res.body.lines as Array<{
      party_id: string;
      party_kind: string;
      account_code: string;
      amount: number;
    }>;
    expect(lines).toHaveLength(4);
    expect(lines.reduce((sum, l) => sum + l.amount, 0)).toBe(26_500);
    const byCode = new Map(lines.map((l) => [l.account_code, l]));
    expect(byCode.get(m1.code)).toMatchObject({
      party_id: m1.partyId,
      party_kind: 'MERCHANT',
      amount: 12_000,
    });
    expect(byCode.get(m2.code)).toMatchObject({
      party_id: m2.partyId,
      party_kind: 'MERCHANT',
      amount: 8_000,
    });
    expect(byCode.get('L-ORG-COM')).toMatchObject({ party_kind: 'ORGANIZER', amount: 5_000 });
    expect(byCode.get('L-OPE-FRAIS')).toMatchObject({ party_kind: 'OPERATOR', amount: 1_500 });
    // Refus : paramètre absent ou mal formé (400), versement inconnu (404), rôle non admis (403), autre prestataire (404).
    const path = `/ledgers/${ledger}/operator-payout-justification`;
    expect((await bo('GET', path, x.w.operatorAdminA)).status).toBe(400);
    expect((await bo('GET', `${path}?payout_id=nope`, x.w.operatorAdminA)).status).toBe(400);
    expect((await bo('GET', `${path}?payout_id=${randomUUID()}`, x.w.operatorAdminA)).status).toBe(
      404,
    );
    expect((await bo('GET', `${path}?payout_id=${payoutId}`, x.w.organizerAdminA)).status).toBe(
      403,
    );
    expect((await bo('GET', `${path}?payout_id=${payoutId}`, operatorB)).status).toBe(404);
  });

  it('3b. OP-N237 levé pour le versement : un PLATFORM_ADMIN lit le justificatif', async () => {
    const res = await bo(
      'GET',
      `/ledgers/${ledger}/operator-payout-justification?payout_id=${payoutId}`,
      x.w.platformAdmin,
    );
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(26_500);
  });

  it('4. créance : droit réduit d’autant ; droit nul ou négatif : aucun versement', async () => {
    const m3 = await merchant(x.p.eventId, ledger, 10_000);
    // Passage en créance sur le prestataire (écrit en SQL dans la fixture) : débit de son compte de pertes.
    await fund('L-OPE-PERTES', -3_000);
    const operator = (await entitlements()).find((r) => r.party_kind === 'OPERATOR')!;
    expect(operator).toMatchObject({ net_claim: 7_000, available: 7_000 });
    // Le versement préparé ne laisse pas la créance de côté.
    const id = (await prepare())!;
    const res = await bo(
      'GET',
      `/ledgers/${ledger}/operator-payout-justification?payout_id=${id}`,
      x.w.operatorAdminA,
    );
    expect(res.body.total).toBe(7_000);
    const amounts = new Map(
      (res.body.lines as Array<{ account_code: string; amount: number }>).map((l) => [
        l.account_code,
        l.amount,
      ]),
    );
    expect(amounts.get(m3.code)).toBe(10_000);
    expect(amounts.get('L-OPE-PERTES')).toBe(-3_000);
    await pay(id, 'VIR-PLT-2');
    expect(await openClaims()).toBe(0);
    // Somme des droits nets négative (créance supérieure aux droits restants) : aucun versement possible.
    await merchant(x.p.eventId, ledger, 2_000);
    await fund('L-OPE-PERTES', -3_000);
    const negative = (await entitlements()).find((r) => r.party_kind === 'OPERATOR')!;
    expect(negative).toMatchObject({ net_claim: -1_000, available: 0 });
    expect(await prepare()).toBeUndefined();
  });

  it('5. charge falsifiée (bénéficiaire prestataire) : demande FAILED, aucun versement', async () => {
    await fund('L-PLT-REDEV', 50);
    const asked = await request([line(x.p.platformPartyId, 50)]);
    expect(asked.status).toBe(202);
    const forged = String(asked.body.approval_request_id);
    await withOwner(async (db) => {
      await db.query('SET session_replication_role = replica');
      await db.query(
        `UPDATE approval_request
            SET payload = jsonb_set(jsonb_set(payload, '{lines,0,beneficiary_kind}', '"OPERATOR"'),
                                    '{lines,0,beneficiary_party_id}', to_jsonb($2::text))
          WHERE id = $1`,
        [forged, x.w.ops.a],
      );
      await db.query('SET session_replication_role = DEFAULT');
    });
    const refused = await bo('POST', `/approval-requests/${forged}/approve`, operator2, {});
    expect(refused.body.status).toBe('FAILED');
    // Le motif, pas seulement l'état : c'est le versement unique qui ne se demande pas (CL098).
    expect(refused.body.failure_reason).toBe(
      'Versement unique : préparé par le système, jamais demandé par un lot.',
    );
    expect(await payoutOf(forged)).toHaveLength(0);
  });
});
