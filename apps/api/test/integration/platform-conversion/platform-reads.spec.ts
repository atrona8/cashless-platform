// Intégration (mission J, WP08 ; FR-001, FR-003, FR-008, FR-010 ; E5, E7) : événement créé par
// l'API en modèle
// PLATFORM, configurations PSP au titulaire plateforme réservées à la plateforme, lectures de la
// plateforme
// (position d'argent, couverture de l'émission), export comptable.
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { ApprovalActionRegistry } from '../../../src/approval/action-registry';
import { TenantTx } from '../../../src/db/tenant-tx';
import { AccountingExportService } from '../../../src/statements/accounting-export.service';
import { ownerRows } from '../../support/media-fixtures';
import type { TestPerson } from '../../support/fake-idp';
import { PlatformWorld } from './platform-fixtures';

/**
 * Les lectures `/platform/*` parcourent TOUS les prestataires actifs, chacun dans sa transaction
 * cloisonnée : sur la base de test partagée (des centaines de prestataires laissés par les autres
 * suites), une lecture dure plusieurs secondes. Délai adapté.
 */
const READS_TIMEOUT = 120_000;

describe('API de la plateforme : événement PLATFORM, configurations PSP, lectures', () => {
  let x: PlatformWorld;
  // L'application de ce monde écoute en HTTPS (mTLS des terminaux) : l'autorité du serveur est
  // fournie.
  const http = () => request(x.pw.sw.api.baseUrl);
  const get = (who: TestPerson, path: string) =>
    http().get(path).ca(x.pw.sw.api.tls.serverCaPem).set('Authorization', `Bearer ${who.token}`);
  const post = (who: TestPerson, path: string, body: object = {}) =>
    http()
      .post(path)
      .ca(x.pw.sw.api.tls.serverCaPem)
      .set('Authorization', `Bearer ${who.token}`)
      .set('Idempotency-Key', randomUUID())
      .send(body);

  beforeAll(async () => {
    x = await PlatformWorld.create();
  }, 240_000);
  afterAll(async () => {
    await x.close();
  });

  describe('création d’événement par l’API (E7)', () => {
    const body = async (extra: object = {}) => {
      const [event] = await ownerRows<{ jurisdiction_id: string }>(
        'SELECT jurisdiction_id FROM event WHERE id = $1',
        [x.w.ids.eventA],
      );
      return {
        organizer_id: x.w.ids.organizerA,
        name: `Festival ${randomUUID()}`,
        currency: 'XOF',
        timezone: 'Africa/Dakar',
        jurisdiction_id: event!.jurisdiction_id,
        funds_holder: 'ORGANIZER',
        ...extra,
      };
    };
    const ledgerOf = (ledgerId: string) =>
      ownerRows<{ funds_model: string; issuer_id: string; funds_holder_id: string }>(
        'SELECT funds_model, issuer_id, funds_holder_id FROM ledger WHERE id = $1',
        [ledgerId],
      );

    it('le grand livre naît PLATFORM, la plateforme émet ; funds_model et issuer ne se règlent pas', async () => {
      const res = await post(
        x.w.organizerAdminA,
        `/operators/${x.w.ops.a}/events`,
        await body({ issuer: 'ORGANIZER', funds_model: 'LEGACY' }),
      );
      expect(res.status).toBe(201);
      expect(res.body.funds_model).toBe('PLATFORM');
      expect(res.body).not.toHaveProperty('issuer');
      const [ledger] = await ledgerOf(res.body.ledger_id);
      expect(ledger).toEqual({
        funds_model: 'PLATFORM',
        issuer_id: x.p.platformPartyId,
        funds_holder_id: x.p.platformPartyId,
      });
      const [event] = await ownerRows<{ funds_model: string }>(
        'SELECT funds_model FROM event WHERE id = $1',
        [res.body.event_id],
      );
      expect(event!.funds_model).toBe('PLATFORM');
    });
  });

  describe('configurations PSP au titulaire plateforme (E5)', () => {
    const operatorId = () => x.w.ops.a;
    const configBody = (holder: string) => ({
      method: 'WAVE',
      provider: 'WAVE',
      holder_party_id: holder,
      secret_ref: `psp/${holder}/ref-${randomUUID().slice(0, 8)}`,
    });
    const organizerPath = () => `/organizers/${x.w.ids.organizerA}/psp-configurations`;

    it('création : un OPERATOR_ADMIN ou un ORGANIZER_ADMIN reçoit 403, jamais une configuration', async () => {
      const before = await ownerRows<{ n: number }>(
        'SELECT count(*)::int AS n FROM psp_configuration WHERE holder_party_id = $1',
        [x.p.platformPartyId],
      );
      for (const who of [x.w.operatorAdminA, x.w.organizerAdminA]) {
        const res = await post(who, organizerPath(), configBody(x.p.platformPartyId));
        expect(res.status).toBe(403);
      }
      const after = await ownerRows<{ n: number }>(
        'SELECT count(*)::int AS n FROM psp_configuration WHERE holder_party_id = $1',
        [x.p.platformPartyId],
      );
      expect(after).toEqual(before);
    });

    it('création au titulaire du prestataire ou de l’organisateur : inchangée (201)', async () => {
      const res = await post(x.w.operatorAdminA, organizerPath(), configBody(x.w.ids.organizerA));
      expect(res.status).toBe(201);
    });

    it('demande d’activation d’une configuration plateforme : 403 pour un OPERATOR_ADMIN', async () => {
      const [config] = await ownerRows<{ id: string }>(
        `INSERT INTO psp_configuration (operator_id, organizer_id, method, provider, holder_party_id,
                secret_ref, status, is_default, valid_from, created_by)
         VALUES ($1, $2, 'WAVE', 'WAVE', $3, $4, 'DRAFT', false, '2026-01-01', $5)
         RETURNING psp_configuration_id AS id`,
        [
          operatorId(),
          x.w.ids.organizerA,
          x.p.platformPartyId,
          `psp/${x.p.platformPartyId}/draft-${randomUUID().slice(0, 8)}`,
          x.w.operatorAdminA.userId,
        ],
      );
      const res = await post(
        x.w.operatorAdminA,
        `/psp-configurations/${config!.id}/approval-requests`,
        {
          status: 'ACTIVE',
          compliance_ref: 'KYB-TEST',
        },
      );
      expect(res.status).toBe(403);
    });

    it('décision : le crochet refuse une personne sans PLATFORM_ADMIN, laisse passer un PLATFORM_ADMIN', async () => {
      const definition = x.pw.sw.api.app
        .get(ApprovalActionRegistry, { strict: false })
        .get('PSP_CONFIGURATION')!;
      const payload = {
        psp_configuration_id: x.p.waveConfigurationId,
        version: 1,
        status: 'SUSPENDED',
        scope_type: 'OPERATOR',
        scope_id: operatorId(),
      };
      const actorOf = (role: string) =>
        ({ principal: { assignments: [{ role }] }, audit: {} }) as never;
      const decide = (role: string) =>
        x.pw.sw.api.app
          .get(TenantTx, { strict: false })
          .run(operatorId(), (client) =>
            definition.guardDecision!(
              { client, request: {} as never, payload, actor: actorOf(role) },
              'APPROVE',
            ),
          );
      await expect(decide('OPERATOR_ADMIN')).rejects.toMatchObject({ status: 403 });
      await expect(decide('PLATFORM_ADMIN')).resolves.toBeUndefined();
    });
  });

  describe('lectures de la plateforme', () => {
    /** Devises, autres que celle de ce monde, d'autres grands livres PLATFORM de la base partagée. */
    const foreignCurrencies = async (): Promise<string[]> =>
      (
        await ownerRows<{ currency: string }>(
          `SELECT DISTINCT currency::text AS currency FROM ledger
            WHERE funds_model = 'PLATFORM' AND currency <> 'XOF'`,
        )
      ).map((row) => row.currency);

    it(
      'un PLATFORM_ADMIN lit la position et la couverture ; un prestataire reçoit 403',
      async () => {
        // La position décrit une seule devise : un autre événement PLATFORM non XOF, créé par une
        // autre suite sur cette base partagée, la rend refusée (409), la couverture reste lue.
        const mixed = (await foreignCurrencies()).length > 0;
        for (const path of ['/platform/cash-position', '/platform/issuance-coverage']) {
          const expected = mixed && path === '/platform/cash-position' ? 409 : 200;
          expect((await get(x.w.platformAdmin, path)).status).toBe(expected);
          for (const who of [x.w.operatorAdminA, x.w.organizerAdminA])
            expect((await get(who, path)).status).toBe(403);
        }
      },
      READS_TIMEOUT,
    );

    it(
      'montants exacts après deux achats d’UV (Wave et espèces)',
      async () => {
        const wallet = await x.wallet();
        const topup = await x.pw.topup({ method: 'WAVE', amount: 20_000, wallet });
        await x.pw.pay(topup.row, { paymentRef: 'pay-reads-1' });
        const cash = await x.wallet();
        await x.pw.tx.run(x.w.ops.a, (client) =>
          x.engine.execute(client, {
            type: 'TOPUP_CASH',
            idempotencyKey: `test-cash:${randomUUID()}`,
            occurredAt: new Date(),
            source: 'ONLINE',
            ledgerId: x.p.ledgerId,
            eventId: x.p.eventId,
            currency: 'XOF',
            payload: { walletId: cash.walletId, cashDesk: x.p.cashSerial, amount: 5000n },
          }),
        );

        const coverage = await get(x.w.platformAdmin, '/platform/issuance-coverage');
        const item = coverage.body.items.find(
          (i: { ledger_id: string }) => i.ledger_id === x.p.ledgerId,
        );
        expect(item).toEqual({
          ledger_id: x.p.ledgerId,
          event_id: x.p.eventId,
          currency: 'XOF',
          converted: 25_000,
          issued: 25_000,
          wallets_paid: 25_000,
          gap: 0,
        });

        const position = await get(x.w.platformAdmin, '/platform/cash-position');
        // Base partagée : un autre événement PLATFORM d'une autre devise rend la position refusée (409
        // CONFLICT_STATE, une seule devise au contrat) ; les montants de ce monde sont alors prouvés
        // par la couverture ci-dessus, seule la position n'est pas lisible.
        if ((await foreignCurrencies()).length > 0) {
          expect([position.status, position.body.code]).toEqual([409, 'CONFLICT_STATE']);
          return;
        }
        expect(position.status).toBe(200);
        expect(position.body.currency).toBe('XOF');
        const event = position.body.events.find(
          (e: { ledger_id: string }) => e.ledger_id === x.p.ledgerId,
        );
        expect(event).toMatchObject({ event_id: x.p.eventId, operator_id: x.w.ops.a });
        // L'argent reçu par le PSP est à la plateforme ; la caisse du guichet n'y figure pas (dette
        // du guichet).
        const psp = event.accounts.find(
          (a: { account_code: string }) => a.account_code === 'A-PSP-WAVE',
        );
        // 20 000 reçus, moins 300 de frais du PSP (150 points de base) prélevés sur ce compte.
        expect(psp.balance).toBe(19_700);
        expect(
          event.accounts.some((a: { account_code: string }) =>
            a.account_code.startsWith('A-CAISSE'),
          ),
        ).toBe(false);
        const sum = position.body.events.flatMap((e: { accounts: Array<{ balance: number }> }) =>
          e.accounts.map((a) => a.balance),
        );
        expect(position.body.total).toBe(sum.reduce((a: number, b: number) => a + b, 0));
      },
      READS_TIMEOUT,
    );
  });

  describe('export comptable (interfaces §2.2)', () => {
    it('les portefeuilles et C-CONVERSION n’entrent ni chez l’organisateur ni chez le prestataire', async () => {
      const tx = x.pw.sw.api.app.get(TenantTx, { strict: false });
      const exporter = x.pw.sw.api.app.get(AccountingExportService, { strict: false });
      const exportOf = (entity: string) =>
        tx.run(x.w.ops.a, (client) =>
          exporter.build(client, x.w.ops.a, entity, '2020-01-01', '2099-12-31'),
        );
      for (const entity of [x.w.ids.organizerA, x.w.ops.a]) {
        const out = await exportOf(entity);
        expect(out.text).not.toContain('WALLET_PAID');
        expect(out.text).not.toContain('CONVERSION');
      }
      // La plateforme n'est pas une entité exportable : la route la refuse (point ouvert, signalé).
      await expect(exportOf(x.p.platformPartyId)).rejects.toMatchObject({ status: 404 });
      // Comptes sans titulaire : rattachés à l'émettrice (la plateforme), ce que lit l'export.
      const owned = await ownerRows<{ code: string; owner: string | null; holder: string }>(
        `SELECT a.code, a.owner_party_id AS owner, l.funds_holder_id AS holder
           FROM account a JOIN ledger l ON l.id = a.ledger_id
          WHERE l.id = $1 AND (a.purpose = 'WALLET_PAID' OR a.code = 'C-CONVERSION')`,
        [x.p.ledgerId],
      );
      expect(owned.length).toBeGreaterThan(0);
      for (const row of owned) {
        expect(row.owner).toBeNull();
        expect(row.holder).toBe(x.p.platformPartyId);
      }
    });
  });
});
