// Intégration (mission AL, WP05 ; FR-007, FR-008, SC-003) : toutes les combinaisons de portée,
// assiette, déclencheur et taxe. Chacune est refusée (422), ou bien sa règle produit une ligne
// d'écriture qui la nomme.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { SqlConfigResolver } from '../../../src/configuration/sql-config-resolver';
import { TenantTx } from '../../../src/db/tenant-tx';
import { buildPurchase } from '../../../src/ledger/builders/festival/purchase';
import { buildTopup } from '../../../src/ledger/builders/festival/topup';
import { buildOperatorFee, buildPlatformFee } from '../../../src/ledger/builders/closing/fees';
import { buildActivationFee } from '../../../src/ledger/builders/festival/promo';
import { CONFIG_RESOLVER } from '../../../src/ledger/ledger.module';
import type { Line } from '../../../src/ledger/types';
import { FEE_SCOPES } from '../../../src/organization/platform/platform.dto';
import { createApiConfigFixture, type ApiConfigFixture } from '../../scenario/api-config-fixture';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { FakeIdp, type TestPerson } from '../../support/fake-idp';

jest.setTimeout(180_000);

type Scope = (typeof FEE_SCOPES)[number];

const BASES = [
  'TOPUP_AMOUNT',
  'SALE_AMOUNT',
  'PER_MEDIA',
  'PER_TERMINAL_DAY',
  'PER_REFUND',
  'FIXED',
  'FEE_AMOUNT',
] as const;
const TRIGGERS = ['REALTIME', 'CLOSING'] as const;
/**
 * Ce que le moteur applique, écrit à part du code : [payeur, bénéficiaire, assiettes, moment].
 * EVENT : frais d'activation, montant fixe par bracelet (ADR-441).
 */
const APPLIED: Record<Scope, [string, string, readonly string[], string]> = {
  PLATFORM_CONTRACT: ['OPE_REDEV', 'PLT_REDEV', ['FEE_AMOUNT'], 'CLOSING'],
  OPERATOR_CONTRACT: ['ORG_FPREST', 'OPE_FRAIS', ['TOPUP_AMOUNT', 'PER_MEDIA'], 'CLOSING'],
  EVENT: ['WALLET_PAID', 'ORG_FFEST', ['PER_MEDIA'], 'REALTIME'],
  PARTICIPATION: ['MERCHANT', 'ORG_COM', ['SALE_AMOUNT'], 'REALTIME'],
  PSP_CONFIGURATION: ['ORG_FPSP', 'PSP_FRAIS', ['TOPUP_AMOUNT'], 'REALTIME'],
};

describe('règles de frais appliquées ou refusées', () => {
  let app: INestApplication;
  let fx: ApiConfigFixture;

  beforeAll(async () => {
    const idp = await FakeIdp.create();
    app = await createTestApp({ identity: idp });
    fx = await createApiConfigFixture(app, idp);
  });

  afterAll(async () => {
    await app.close();
  });

  const target = (scope: Scope): string =>
    ({
      PLATFORM_CONTRACT: fx.platformContractId,
      OPERATOR_CONTRACT: fx.contractId,
      EVENT: fx.eventId,
      PARTICIPATION: fx.participations.FOOD,
      PSP_CONFIGURATION: fx.pspConfigurations.WAVE,
    })[scope];
  const writer = (scope: Scope): TestPerson =>
    scope === 'PLATFORM_CONTRACT'
      ? fx.people.platformAdmin
      : scope === 'EVENT' || scope === 'PARTICIPATION'
        ? fx.people.organizerAdmin
        : fx.people.operatorAdmin;
  const rule = (scope: Scope, over: object = {}) => ({
    scope_type: scope,
    scope_id: target(scope),
    payer_purpose: APPLIED[scope][0],
    beneficiary_purpose: APPLIED[scope][1],
    basis: APPLIED[scope][2][0] ?? 'PER_MEDIA',
    trigger: APPLIED[scope][3],
    fixed_amount: 10,
    ...over,
  });
  const post = (who: TestPerson, path: string, body: object) =>
    request(app.getHttpServer())
      .post(`/v1/operators/${fx.parties.OPE}${path}`)
      .set('Authorization', `Bearer ${who.token}`)
      .set('Idempotency-Key', randomUUID())
      .send(body);
  const create = (scope: Scope, over: object = {}) =>
    post(
      writer(scope),
      scope === 'PLATFORM_CONTRACT' ? '/platform-fee-rules' : '/fee-rules',
      rule(scope, over),
    );

  it.each(FEE_SCOPES)(
    '%s : chaque assiette, déclencheur et taxe comprise ou non',
    async (scope) => {
      const [, , bases, applied] = APPLIED[scope];
      const got: string[] = [];
      const want: string[] = [];
      for (const basis of BASES)
        for (const trigger of TRIGGERS)
          for (const tax_inclusive of [true, false]) {
            const res = await create(scope, { basis, trigger, tax_inclusive });
            const accepted = bases.includes(basis) && trigger === applied && tax_inclusive;
            const key = `${basis}/${trigger}/${tax_inclusive}`;
            got.push(`${key}=${res.status}`);
            // Acceptable : la fixture porte déjà la règle (409), la forme est donc passée.
            want.push(`${key}=${accepted ? 409 : 422}`);
          }
      expect(got).toEqual(want);
    },
  );

  it.each(FEE_SCOPES.filter((scope) => scope !== 'PSP_CONFIGURATION'))(
    '%s : d’autres comptes que ceux que le moteur mouvemente sont refusés',
    async (scope) => {
      expect((await create(scope, { payer_purpose: 'ORG_PERTES' })).status).toBe(422);
      expect((await create(scope, { beneficiary_purpose: 'ORG_PLACE' })).status).toBe(422);
    },
  );

  it('PSP : une seconde règle ouverte sur d’autres comptes resterait sans effet : 409', async () => {
    const res = await create('PSP_CONFIGURATION', { beneficiary_purpose: 'OPE_FPSP' });
    expect(res.status).toBe(409);
  });

  it.each(FEE_SCOPES)('%s : une taxe que le profil n’applique pas est refusée', async (scope) => {
    const res = await create(scope, { tax_code: 'AUTRE' });
    expect(res.status).toBe(422);
  });

  describe('taxe présente au profil, mais que le moteur n’applique pas', () => {
    beforeAll(async () => {
      // Un profil à deux taxes (la TVA reste l'appliquée), dernier du pays et celui de l'événement.
      await withOwner(async (db) => {
        const { rows } = await db.query<{ id: string }>(
          `INSERT INTO jurisdiction_profile (country_code, version, valid_from,
                                             breakage_destination, rules)
           SELECT country_code, (SELECT max(version) + 1 FROM jurisdiction_profile
                                  WHERE country_code = j.country_code),
                  valid_from, breakage_destination,
                  jsonb_set(rules, '{taxes,AUTRE}', '{"rate_bps": 100, "inclusive": true}')
             FROM jurisdiction_profile j WHERE id = $1 RETURNING id`,
          [fx.jurisdictionId],
        );
        await db.query('UPDATE event SET jurisdiction_id = $1 WHERE id = $2', [
          rows[0]!.id,
          fx.eventId,
        ]);
      });
    });

    afterAll(async () => {
      await withOwner((db) =>
        db.query('UPDATE event SET jurisdiction_id = $1 WHERE id = $2', [
          fx.jurisdictionId,
          fx.eventId,
        ]),
      );
    });

    it.each(FEE_SCOPES.filter((s) => APPLIED[s][2].length > 0))(
      '%s : refusée (422)',
      async (scope) => {
        const res = await create(scope, { tax_code: 'AUTRE' });
        expect(res.status).toBe(422);
        expect(res.text).toContain('AUTRE');
      },
    );
  });

  it('frais par support : un taux serait ignoré, il est refusé', async () => {
    for (const scope of ['EVENT', 'OPERATOR_CONTRACT'] as const)
      expect((await create(scope, { basis: 'PER_MEDIA', rate_bps: 100 })).status).toBe(422);
  });

  it('chaque combinaison acceptée produit une ligne qui nomme sa règle', async () => {
    const resolver = app.get<SqlConfigResolver>(CONFIG_RESOLVER);
    const config = await app.get(TenantTx).run(fx.parties.OPE, (client) =>
      resolver.resolve({
        ledgerId: fx.ledgerId,
        eventId: fx.eventId,
        occurredAt: new Date('2026-12-11T18:00:00Z'),
        pspConfigurationId: fx.pspConfigurations.WAVE,
        client,
      }),
    );
    const balances = { promo: 0n, paid: 100_000n };
    const ctx = { config, balances } as never;
    const command = (payload: object) => ({ source: 'ONLINE', payload }) as never;
    const lines: Line[] = [
      ...buildPurchase(
        command({
          walletId: fx.wallets.W01,
          participationId: fx.participations.FOOD,
          amount: 10_000n,
        }),
        ctx,
      ),
      ...buildTopup(command({ walletId: fx.wallets.W01, channel: 'WAVE', amount: 10_000n }), ctx),
      ...buildOperatorFee(command({ bases: { TOPUP_AMOUNT: 1_000_000n, PER_MEDIA: 10n } }), ctx),
      ...buildPlatformFee(command({ operatorFeeHt: 100_000n }), ctx),
      ...buildActivationFee(command({ walletIds: [fx.wallets.W01] }), ctx),
    ];
    const open = await withOwner(async (db) => {
      const { rows } = await db.query<{ id: string }>(
        `SELECT id FROM fee_rule WHERE valid_to IS NULL
            AND scope_id = ANY($1::uuid[]) ORDER BY id`,
        [FEE_SCOPES.filter((scope) => APPLIED[scope][2].length > 0).map(target)],
      );
      return rows.map((row) => row.id);
    });
    expect([...new Set(lines.flatMap((line) => line.feeRuleId ?? []))].sort()).toEqual(open.sort());
    expect(open).toHaveLength(6);
  });

  it('EVENT : montant fixe positif seulement, sans minimum ni plafond (ADR-441)', async () => {
    for (const over of [{ fixed_amount: 0 }, { min_amount: 5 }, { max_amount: 500 }]) {
      const res = await create('EVENT', over);
      expect(res.status).toBe(422);
      expect(res.text).toContain('montant fixe');
    }
  });

  it('une règle enregistrée non appliquée reste lisible, non remplaçable', async () => {
    const id = await withOwner(async (db) => {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose,
                               beneficiary_purpose, basis, trigger, valid_from)
         VALUES ($1, 'EVENT', $2, 'WALLET_PAID', 'ORG_FFEST', 'PER_REFUND', 'REALTIME',
                 '2026-01-01') RETURNING id`,
        [fx.parties.OPE, fx.eventId],
      );
      return rows[0]!.id;
    });
    const list = await request(app.getHttpServer())
      .get(`/v1/operators/${fx.parties.OPE}/fee-rules?scope_type=EVENT&scope_id=${fx.eventId}`)
      .set('Authorization', `Bearer ${fx.people.organizerAdmin.token}`);
    expect(list.body.data.map((item: { fee_rule_id: string }) => item.fee_rule_id)).toContain(id);
    const replaced = await post(
      fx.people.organizerAdmin,
      `/fee-rules/${id}/replacements`,
      rule('EVENT', { basis: 'PER_REFUND' }),
    );
    expect(replaced.status).toBe(422);
    const [kept] = await withOwner(
      async (db) =>
        (await db.query(`SELECT valid_to FROM fee_rule WHERE id = $1`, [id])).rows as {
          valid_to: Date | null;
        }[],
    );
    expect(kept!.valid_to).toBeNull();
  });

  it('en service : la demande à deux est refusée à son dépôt, sans rien enregistrer', async () => {
    await withOwner(async (db) => {
      await db.query('BEGIN');
      await db.query(`SELECT set_config('app.operator_id', $1, true)`, [fx.parties.OPE]);
      await db.query(`SELECT set_event_status($1, 'LIVE', $2)`, [
        fx.eventId,
        fx.people.organizerAdmin.userId,
      ]);
      await db.query('COMMIT');
    });
    const count = () =>
      withOwner(
        async (db) =>
          (
            await db.query<{ n: number }>(
              `SELECT count(*)::int AS n FROM approval_request
                WHERE action = 'FEE_RULE_CHANGE' AND operator_id = $1`,
              [fx.parties.OPE],
            )
          ).rows[0]!.n,
      );
    const before = await count();
    expect((await create('EVENT', { fixed_amount: 0 })).status).toBe(422);
    expect((await create('PARTICIPATION', { trigger: 'CLOSING' })).status).toBe(422);
    expect(await count()).toBe(before);
  });
});
