// Intégration (mission J, WP06 ; FR-005, FR-006, SC-003, ADR-313) : dette du détenteur du guichet en modèle PLATFORM.
// Lecture `getDeskDebt`, passage en `SETTLING` refusé tant que la dette ou l'écart de couverture reste, passage en
// créance `DESK_DEBT_WRITEOFF` à deux `PLATFORM_ADMIN` après le délai. LIMITE CONNUE (compte rendu du lot) : une
// personne `PLATFORM_ADMIN` n'a jamais de prestataire (la base refuse de l'en rattacher) et les routes du lot n'ont
// pas de `{operator_id}` : par HTTP elle reçoit 403. Le passage en créance est donc prouvé par les services
// (`DeskDebtWriteoffActions`, `ApprovalService`, registre réel, base réelle) ; un test fige le 403 HTTP, pour qu'il
// échoue si le droit est élargi sans décision du porteur.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { ApprovalService, type ApprovalActor } from '../../../src/approval/approval.service';
import { DeskDebtWriteoffActions } from '../../../src/cash-sessions/desk-debt-writeoff-action';
import { DESK_DEBT_WRITEOFF_ROLES } from '../../../src/cash-sessions/desk-debt-writeoff-action';
import type { Assignment } from '../../../src/identity/principal';
import type { LedgerCommand } from '../../../src/ledger/types';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import { secondPerson, settled } from '../../support/two-persons';
import { PlatformWorld, type PlatformEvent } from './platform-fixtures';

jest.setTimeout(300_000);

describe('dette du guichet en modèle PLATFORM (WP06)', () => {
  let x: PlatformWorld;
  let pa1: TestPerson;
  let pa2: TestPerson;
  let seedEvent: () => Promise<PlatformEvent>;
  /** ORGANIZER_ADMIN d'un autre organisateur du même prestataire. */
  let strangerOrganizer: TestPerson;

  beforeAll(async () => {
    x = await PlatformWorld.create();
    seedEvent = () =>
      (x as unknown as { seedPlatformEvent: () => Promise<PlatformEvent> }).seedPlatformEvent();
    await withOwner(async (db) => {
      const person = () =>
        x.w.idp.createPerson(db, {
          operatorId: null,
          roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
        });
      const other = randomUUID();
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
         VALUES ($1, 'ORGANIZER', $2, 'Organisateur voisin', 'SN')`,
        [other, x.w.ops.a],
      );
      strangerOrganizer = await x.w.idp.createPerson(db, {
        operatorId: x.w.ops.a,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: other }],
      });
      pa1 = await person();
      pa2 = await person();
    });
  });
  afterAll(async () => {
    await x?.close();
  });

  const bo = (
    method: 'GET' | 'POST',
    path: string,
    who: TestPerson,
    body?: unknown,
    extra: Record<string, string> = {},
  ) => x.pw.sw.bo(method, path, who, body, method === 'POST' ? randomUUID() : null, extra);
  const operatorAdmin = () => x.w.operatorAdminA;
  const organizerAdmin = () => x.w.organizerAdminA;
  const debtOf = (ev: PlatformEvent, who: TestPerson) =>
    bo('GET', `/ledgers/${ev.ledgerId}/desk-debt`, who);
  const approveHttp = (id: unknown, who: TestPerson) =>
    bo('POST', `/approval-requests/${String(id)}/approve`, who, {});
  // Passage en créance : par les services (registre et base réels), la personne étant décrite par ses attributions.
  const platformAdmin: Assignment[] = [
    { role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM', scopeId: null },
  ];
  const actorOf = (who: TestPerson, assignments: Assignment[]): ApprovalActor => ({
    principal: {
      userId: who.userId,
      operatorId: who === pa1 || who === pa2 ? null : x.w.ops.a,
      assignments,
      issuer: 'test',
      subject: who.subject,
    },
    audit: {
      actorId: who.userId,
      actorRole: assignments[0]!.role,
      origin: 'test',
      requestId: null,
    },
  });
  const asPa = (who: TestPerson) => actorOf(who, platformAdmin);
  const asOperator = () =>
    actorOf(operatorAdmin(), [
      { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: x.w.ops.a },
    ]);
  const asOrganizer = () =>
    actorOf(organizerAdmin(), [
      { role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: x.w.ids.organizerA },
    ]);
  const writeoffs$ = () => x.pw.sw.api.app.get(DeskDebtWriteoffActions, { strict: false });
  const approvals$ = () => x.pw.sw.api.app.get(ApprovalService, { strict: false });
  const request = (ev: PlatformEvent, actor: ApprovalActor, reason = 'Dette échue.') =>
    x.pw.tx.run(x.w.ops.a, (client) =>
      writeoffs$().request(client, x.w.ops.a, { ledgerId: ev.ledgerId, reason }, actor),
    );
  const decide = (id: string, actor: ApprovalActor) =>
    x.pw.tx.run(x.w.ops.a, (client) => approvals$().approve(client, x.w.ops.a, id, null, actor));
  /** Erreur métier attendue : statut HTTP et code du problème. */
  const refusal = async (promise: Promise<unknown>) => {
    const error = (await promise.then(
      () => null,
      (e: unknown) => e,
    )) as { status?: number; code?: string; detail?: string } | null;
    expect(error).not.toBeNull();
    return error!;
  };
  let organizerAdmin2: TestPerson | undefined;
  const settle = async (ev: PlatformEvent, language = 'fr') => {
    organizerAdmin2 ??= await secondPerson(
      x.w.idp,
      x.w.ops.a,
      'ORGANIZER_ADMIN',
      x.w.ids.organizerA,
    );
    const res = await bo(
      'POST',
      `/operators/${x.w.ops.a}/events/${ev.eventId}/status-transitions`,
      organizerAdmin(),
      { to: 'SETTLING' },
      { 'accept-language': language },
    );
    return settled(res, (id) => approveHttp(id, organizerAdmin2!));
  };
  const eventStatus = async (ev: PlatformEvent) =>
    (
      await ownerRows<{ s: string }>('SELECT status::text AS s FROM event WHERE id = $1', [
        ev.eventId,
      ])
    )[0]!.s;
  const requestStatus = async (id: unknown) =>
    (
      await ownerRows<{ status: string; failure_code: string | null }>(
        'SELECT status, failure_code FROM approval_request WHERE id = $1',
        [id],
      )
    )[0]!;
  const writeoffsOf = (ev: PlatformEvent) =>
    ownerRows<{ id: string; source: string; created_by: string; approved_by: string }>(
      `SELECT id, source, created_by, approved_by FROM journal_transaction
        WHERE ledger_id = $1 AND type = 'DESK_DEBT_TO_OPERATOR'`,
      [ev.ledgerId],
    );

  /** Commande du moteur sous la transaction du prestataire. */
  const run = (command: LedgerCommand) =>
    x.pw.tx.run(x.w.ops.a, (client) => x.engine.execute(client, command));
  const base = (ev: PlatformEvent) => ({
    idempotencyKey: `test-wp06:${randomUUID()}`,
    occurredAt: new Date(),
    ledgerId: ev.ledgerId,
    eventId: ev.eventId,
    currency: 'XOF',
  });
  /** Recharge en espèces puis fermeture de caisse : `amount` en transit. */
  async function fundTransit(ev: PlatformEvent, amount: bigint): Promise<string> {
    const wallet = await x.pw.wallet({ ledgerId: ev.ledgerId });
    const topup = await run({
      ...base(ev),
      type: 'TOPUP_CASH',
      source: 'ONLINE',
      payload: { walletId: wallet.walletId, cashDesk: ev.cashSerial, amount },
    } as LedgerCommand);
    // Fermeture de caisse comme la route la fait : session CLOSING, écriture `cash-close:<session>` (fixture).
    const sessionId = await withOwner(async (db) => {
      await db.query('ALTER TABLE cash_session DISABLE TRIGGER USER');
      try {
        const { rows } = await db.query<{ id: string }>(
          `UPDATE cash_session SET status = 'CLOSING', counted_amount = $2, expected_amount = $2,
                closed_by = opened_by WHERE event_id = $1 RETURNING cash_session_id AS id`,
          [ev.eventId, String(amount)],
        );
        return rows[0]!.id;
      } finally {
        await db.query('ALTER TABLE cash_session ENABLE TRIGGER USER');
      }
    });
    await run({
      ...base(ev),
      idempotencyKey: `cash-close:${sessionId}`,
      type: 'CASH_CLOSE',
      source: 'ONLINE',
      payload: { cashDesk: ev.cashSerial, counted: amount, expected: amount },
    } as LedgerCommand);
    return topup.transactionId!;
  }
  /** Dépôt en banque écrit par le moteur (deux personnes), sans passer par la route. */
  const depositDirect = (ev: PlatformEvent, amount: bigint) =>
    run({
      ...base(ev),
      type: 'CASH_DEPOSIT',
      source: 'BACKOFFICE',
      createdBy: operatorAdmin().userId,
      approvedBy: organizerAdmin().userId,
      payload: { amount },
    } as LedgerCommand);
  /** Événement porté à RECONCILING (sessions de caisse fermées en fixture, comme `closing-world`). */
  async function toReconciling(ev: PlatformEvent): Promise<void> {
    await withOwner(async (db) => {
      await db.query('ALTER TABLE cash_session DISABLE TRIGGER USER');
      try {
        await db.query(
          `UPDATE cash_session SET status = 'CLOSED', closed_at = now(), counted_amount = 0,
                  expected_amount = 0, closed_by = opened_by,
                  close_tx_id = (SELECT id FROM journal_transaction
                                  WHERE ledger_id = $1 AND type = 'CASH_CLOSE' LIMIT 1)
            WHERE event_id = $2`,
          [ev.ledgerId, ev.eventId],
        );
      } finally {
        await db.query('ALTER TABLE cash_session ENABLE TRIGGER USER');
      }
    });
    for (const to of ['CLOSING', 'RECONCILING']) {
      await x.pw.tx.run(x.w.ops.a, (client) =>
        client.query('SELECT set_event_status($1, $2, $3)', [
          ev.eventId,
          to,
          operatorAdmin().userId,
        ]),
      );
    }
  }
  const endedDaysAgo = (ev: PlatformEvent, days: number) =>
    ownerRows(
      `UPDATE event SET starts_at = now() - make_interval(days => $2 + 2),
                        ends_at = now() - make_interval(days => $2) WHERE id = $1`,
      [ev.eventId, days],
    );

  it('le contrat nomme PLATFORM_ADMIN seul pour le passage en créance (constante bornée)', () => {
    expect([...DESK_DEBT_WRITEOFF_ROLES]).toEqual(['PLATFORM_ADMIN']);
  });

  it('date d’ouverture (0109, DEFINER étroit) : lue pour son prestataire, refusée pour un autre, réglage fermé', async () => {
    const read = (operator: string) =>
      x.pw.tx.run(operator, (client) =>
        client.query<{ d: Date }>('SELECT desk_debt_writeoff_open_at($1) AS d', [x.p.ledgerId]),
      );
    // Événement sans date de fin : refus fermé, mais lu sans erreur de droit.
    expect(String((await read(x.w.ops.a)).rows[0]!.d)).toBe('Infinity');
    await expect(read(x.w.ops.b)).rejects.toMatchObject({ code: 'P0002' });
    // La table des réglages reste fermée à l'API : seule la fonction en lit une valeur.
    await expect(
      x.pw.tx.run(x.w.ops.a, (client) => client.query('SELECT 1 FROM edge_platform_setting')),
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('dette de 50 000 en transit : lecture, passage en SETTLING refusé (fr et en), dépôt, passage accepté', async () => {
    const ev = x.p;
    await fundTransit(ev, 50_000n);
    const read = await debtOf(ev, operatorAdmin());
    expect(read.status).toBe(200);
    expect(contractViolations('DeskDebt', read.body)).toEqual([]);
    expect(read.body).toMatchObject({
      ledger_id: ev.ledgerId,
      event_id: ev.eventId,
      in_cash_desks: 0,
      in_transit: 50_000,
      deposited: 0,
      written_off: 0,
      outstanding: 50_000,
      currency: 'XOF',
      writeoff_opens_at: null,
    });
    // Lecture : ORGANIZER_ADMIN de l'événement ; un autre prestataire ne voit rien (404).
    expect((await debtOf(ev, organizerAdmin())).status).toBe(200);
    expect((await debtOf(ev, x.pw.sw.operatorAdminOp2)).status).toBe(404);
    expect((await debtOf(ev, x.w.cashierA)).status).toBe(403);
    // Un ORGANIZER_ADMIN ne lit que les événements de ses organisateurs.
    expect((await debtOf(ev, strangerOrganizer)).status).toBe(403);

    await toReconciling(ev);
    // Date limite de synchronisation dépassée : les terminaux ne bloquent pas le passage.
    await endedDaysAgo(ev, 20);
    const conditions = await bo(
      'GET',
      `/operators/${x.w.ops.a}/events/${ev.eventId}/status-conditions?to=SETTLING`,
      operatorAdmin(),
    );
    expect(
      (conditions.body as unknown as Array<{ code: string }>).find(
        (c) => c.code === 'DESK_DEBT_OPEN',
      ),
    ).toMatchObject({
      met: false,
      source: 'DATABASE',
    });
    const refused = await settle(ev);
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('CLOSING_CONDITION_NOT_MET');
    expect(refused.body.detail).toContain('DESK_DEBT_OPEN');
    expect(refused.body.detail).toContain('50000 XOF');
    expect(refused.body.detail).toMatch(/dépôt ou passage en créance/);
    const english = await settle(ev, 'en');
    expect(english.body.detail).toMatch(/still owes 50000 XOF/);
    expect(await eventStatus(ev)).toBe('RECONCILING');

    // Dépôt en banque à deux personnes : la dette est soldée, aucune UV émise par le dépôt.
    const wallets = await x.balance(ev.ledgerId, 'A-TRANSIT');
    expect(wallets).toBe(50_000n);
    const req = await bo(
      'POST',
      `/ledgers/${ev.ledgerId}/cash-deposits/approval-requests`,
      operatorAdmin(),
      {
        amount: 50_000,
        bank_reference: 'BORD-WP06',
      },
    );
    expect(req.status).toBe(202);
    expect((await approveHttp(req.body.approval_request_id, organizerAdmin())).status).toBe(200);
    expect((await debtOf(ev, operatorAdmin())).body).toMatchObject({
      outstanding: 0,
      in_transit: 0,
      deposited: 50_000,
    });
    expect(
      (
        await ownerRows<{ gap: string }>(
          'SELECT gap::text FROM issuance_coverage WHERE ledger_id = $1',
          [ev.ledgerId],
        )
      )[0]!.gap,
    ).toBe('0');
    // Plus de dette à passer en créance : 409 (même par un PLATFORM_ADMIN).
    expect((await refusal(request(ev, asPa(pa1)))).status).toBe(409);
    const accepted = await settle(ev);
    expect(accepted.status).toBe(200);
    expect(await eventStatus(ev)).toBe('SETTLING');
  });

  it('passage en créance : rôles, date d’ouverture, deux personnes distinctes, écriture exacte', async () => {
    const ev = await seedEvent();
    await fundTransit(ev, 30_000n);
    await toReconciling(ev);

    // Rôles : seul PLATFORM_ADMIN demande.
    expect((await refusal(request(ev, asOperator()))).status).toBe(403);
    expect((await refusal(request(ev, asOrganizer()))).status).toBe(403);
    // Sans date de fin de l'événement : jamais ouvert (refus fermé).
    expect((await refusal(request(ev, asPa(pa1)))).status).toBe(409);
    // Avant le délai de 15 jours : 409 qui nomme la date.
    await endedDaysAgo(ev, 5);
    const early = await refusal(request(ev, asPa(pa1)));
    expect(early.status).toBe(409);
    const opens = (await debtOf(ev, operatorAdmin())).body.writeoff_opens_at as string;
    expect(Date.parse(opens)).toBeGreaterThan(Date.now());
    expect(early.detail).toContain(opens);
    expect(await writeoffsOf(ev)).toHaveLength(0);

    // Après le délai : demande acceptée, rien d'écrit.
    await endedDaysAgo(ev, 20);
    const req = await request(ev, asPa(pa1));
    expect(contractViolations('ApprovalRequest', JSON.parse(JSON.stringify(req)))).toEqual([]);
    expect(req).toMatchObject({
      action: 'DESK_DEBT_WRITEOFF',
      status: 'PENDING',
      target_id: ev.ledgerId,
      requested_by: pa1.userId,
    });
    expect(await writeoffsOf(ev)).toHaveLength(0);
    // Le valideur est une autre personne, et PLATFORM_ADMIN.
    const id = req.approval_request_id;
    expect((await refusal(decide(id, asPa(pa1)))).status).toBe(403);
    expect((await refusal(decide(id, asOrganizer()))).status).toBe(403);
    expect((await refusal(decide(id, asOperator()))).status).toBe(403);
    expect((await requestStatus(id)).status).toBe('PENDING');
    expect(await writeoffsOf(ev)).toHaveLength(0);

    expect((await decide(id, asPa(pa2))).status).toBe('EXECUTED');
    expect((await requestStatus(id)).status).toBe('EXECUTED');
    const [tx] = await writeoffsOf(ev);
    expect(tx).toMatchObject({
      source: 'BACKOFFICE',
      created_by: pa1.userId,
      approved_by: pa2.userId,
    });
    // Écriture exacte : la dette (A-TRANSIT) devient une perte du prestataire, du montant relu à l'exécution.
    const lines = await x.lines(tx!.id);
    expect(lines).toHaveLength(2);
    expect(lines.find((l) => l.amount === '-30000')!.code).toBe('A-TRANSIT');
    expect(lines.find((l) => l.amount === '30000')!.code).not.toBe('A-TRANSIT');
    expect(await x.balance(ev.ledgerId, 'A-TRANSIT')).toBe(0n);
    expect((await debtOf(ev, operatorAdmin())).body).toMatchObject({
      outstanding: 0,
      written_off: 30_000,
    });
    // Un passage en SETTLING est désormais accepté.
    expect((await settle(ev)).status).toBe(200);
    expect(await eventStatus(ev)).toBe('SETTLING');
  });

  it('dépôt arrivé entre la demande et l’exécution : la demande passe FAILED, aucune écriture', async () => {
    const ev = await seedEvent();
    await fundTransit(ev, 10_000n);
    await toReconciling(ev);
    await endedDaysAgo(ev, 20);
    const req = await request(ev, asPa(pa1));
    await depositDirect(ev, 10_000n);
    await decide(req.approval_request_id, asPa(pa2));
    const failed = await requestStatus(req.approval_request_id);
    expect(failed).toMatchObject({ status: 'FAILED', failure_code: 'CLOSING_CONDITION_NOT_MET' });
    expect(await writeoffsOf(ev)).toHaveLength(0);
    expect(await x.balance(ev.ledgerId, 'A-TRANSIT')).toBe(0n);
  });

  it('couverture : un écart refuse le passage en SETTLING (409) et l’anomalie survit au refus', async () => {
    const ev = await seedEvent();
    const topupTx = await fundTransit(ev, 1_000n);
    await depositDirect(ev, 1_000n);
    await toReconciling(ev);
    await endedDaysAgo(ev, 20);
    // Écart provoqué en SQL (propriétaire) : 500 UV de plus créditées que d'argent converti.
    await withOwner(async (db) => {
      await db.query('ALTER TABLE posting DISABLE TRIGGER USER');
      try {
        await db.query(
          `UPDATE posting p SET amount = -1500 FROM account a
            WHERE a.id = p.account_id AND p.transaction_id = $1 AND a.purpose = 'WALLET_PAID'`,
          [topupTx],
        );
      } finally {
        await db.query('ALTER TABLE posting ENABLE TRIGGER USER');
      }
    });
    expect((await debtOf(ev, operatorAdmin())).body.outstanding).toBe(0);
    const before = await ownerRows(
      `SELECT 1 FROM anomaly WHERE ledger_id = $1 AND kind = 'ISSUANCE_COVERAGE_GAP'`,
      [ev.ledgerId],
    );
    expect(before).toHaveLength(0);
    const refused = await settle(ev);
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('CLOSING_CONDITION_NOT_MET');
    expect(refused.body.detail).toContain('ISSUANCE_COVERAGE');
    expect(refused.body.detail).toContain('500 XOF');
    expect(await eventStatus(ev)).toBe('RECONCILING');
    const anomalies = await ownerRows<{ amount: string; status: string }>(
      `SELECT amount::text, status FROM anomaly WHERE ledger_id = $1 AND kind = 'ISSUANCE_COVERAGE_GAP'`,
      [ev.ledgerId],
    );
    expect(anomalies).toEqual([{ amount: '500', status: 'OPEN' }]);
    // Un second essai n'ouvre pas une seconde anomalie le même jour.
    expect((await settle(ev)).status).toBe(409);
    expect(
      await ownerRows(
        `SELECT 1 FROM anomaly WHERE ledger_id = $1 AND kind = 'ISSUANCE_COVERAGE_GAP'`,
        [ev.ledgerId],
      ),
    ).toHaveLength(1);
  });

  it('limite connue : un PLATFORM_ADMIN sans prestataire reçoit 403 sur les routes sans prestataire (lecture : voir ADR-350 ; passage en créance non élargi)', async () => {
    const ev = x.p;
    expect((await debtOf(ev, pa1)).status).toBe(403);
    expect(
      (
        await bo('POST', `/ledgers/${ev.ledgerId}/desk-debt-writeoffs/approval-requests`, pa1, {
          reason: 'Essai.',
        })
      ).status,
    ).toBe(403);
    // Les rôles du prestataire n'ouvrent pas la demande de passage en créance.
    expect(
      (
        await bo(
          'POST',
          `/ledgers/${ev.ledgerId}/desk-debt-writeoffs/approval-requests`,
          operatorAdmin(),
          {
            reason: 'Essai.',
          },
        )
      ).status,
    ).toBe(403);
  });

  it('ADR-350 : la plateforme lit la dette par le chemin du prestataire (getOperatorDeskDebt) ; isolement inchangé', async () => {
    const ev = x.p;
    const via = (operator: string, who: TestPerson) =>
      bo('GET', `/operators/${operator}/ledgers/${ev.ledgerId}/desk-debt`, who);
    const direct = await debtOf(ev, operatorAdmin());
    const platform = await via(x.w.ops.a, pa1);
    expect(platform.status).toBe(200);
    expect(contractViolations('DeskDebt', platform.body)).toEqual([]);
    expect(platform.body).toEqual(direct.body);
    // Prestataire du chemin différent de celui du grand livre : rien (404), même pour la plateforme.
    expect((await via(x.w.ops.b, pa1)).status).toBe(404);
    // Un rôle de prestataire ne vise que le sien ; un caissier n'a pas le droit de lire.
    expect((await via(x.w.ops.a, operatorAdmin())).status).toBe(200);
    expect((await via(x.w.ops.a, x.pw.sw.operatorAdminOp2)).status).toBe(404);
    expect((await via(x.w.ops.a, x.w.cashierA)).status).toBe(403);
    expect((await via(x.w.ops.a, strangerOrganizer)).status).toBe(403);
  });

  it('LEGACY : getDeskDebt à zéro (contrat), passage en créance refusé, conditions de SETTLING inchangées', async () => {
    const ledgerId = x.pw.ev.ledgerId;
    const res = await bo('GET', `/ledgers/${ledgerId}/desk-debt`, operatorAdmin());
    expect(res.status).toBe(200);
    expect(contractViolations('DeskDebt', res.body)).toEqual([]);
    expect(res.body).toMatchObject({
      ledger_id: ledgerId,
      desk_holder_id: null,
      in_cash_desks: 0,
      in_transit: 0,
      outstanding: 0,
      writeoff_opens_at: null,
    });
    const legacy = await refusal(
      request({ ...x.p, ledgerId, eventId: x.pw.ev.eventId }, asPa(pa1)),
    );
    expect(legacy.status).toBe(409);
    expect(legacy.detail).toMatch(/modèle plateforme/);
    const conditions = await bo(
      'GET',
      `/operators/${x.w.ops.a}/events/${x.pw.ev.eventId}/status-conditions?to=SETTLING`,
      operatorAdmin(),
    );
    const codes = (conditions.body as unknown as Array<{ code: string }>).map((c) => c.code);
    expect(codes).not.toContain('DESK_DEBT_OPEN');
    expect(codes).not.toContain('ISSUANCE_COVERAGE');
    expect(
      await ownerRows('SELECT 1 FROM approval_request WHERE target_id = $1', [ledgerId]),
    ).toHaveLength(0);
  });
});
