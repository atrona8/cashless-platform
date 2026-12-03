// Intégration : les types retirés par ADR-302 (`WALLET_REFUND`, `BREAKAGE_REVERSAL`) sont refusés par le moteur, dans
// tout statut d'événement et de grand livre, et jamais écrits. Le grand livre `LOCKED` est fermé à toute écriture
// (ADR-307). Ce fichier remplace la matrice d'acceptation du REVERSAL d'un remboursement (mission 9a, ADR-189).
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { TenantTx } from '../../../src/db/tenant-tx';
import { ProblemException } from '../../../src/errors/problem';
import { LedgerEngineService } from '../../../src/ledger/ledger-engine.service';
import { CONFIG_RESOLVER, LedgerModule } from '../../../src/ledger/ledger.module';
import type { LedgerCommand } from '../../../src/ledger/types';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import {
  createMiniFixture,
  inMemoryConfigResolver,
  type MiniFixture,
} from '../engine/mini-fixture';

describe('types retirés et grand livre verrouillé (intégration)', () => {
  let app: INestApplication;
  let fx: MiniFixture;
  let engine: LedgerEngineService;
  let tx: TenantTx;
  let seq = 0;
  const author = randomUUID();
  const approver = randomUUID();

  beforeAll(async () => {
    fx = await createMiniFixture();
    app = await createTestApp({
      imports: [
        LedgerModule.register({
          provide: CONFIG_RESOLVER,
          useValue: inMemoryConfigResolver(() => fx.config),
        }),
      ],
    });
    await withOwner(async (db) => {
      for (const [id, name] of [
        [author, 'auteur'],
        [approver, 'valideur'],
      ] as const) {
        await db.query(
          `INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
           VALUES ($1, $2, 'https://idp.test', $5, $3, $4)`,
          [id, fx.operatorId, `${name}-${id}@test`, name, `s-${id}`],
        );
      }
    });
    engine = app.get(LedgerEngineService);
    tx = app.get(TenantTx);
    await tx.run(fx.operatorId, (client) =>
      engine.execute(client, {
        type: 'TOPUP',
        idempotencyKey: 'wave:seed-retired',
        occurredAt: new Date(),
        source: 'PSP_WEBHOOK',
        ledgerId: fx.ledgerId,
        eventId: fx.eventId,
        currency: 'XOF',
        payload: { walletId: fx.wallet1, channel: 'WAVE', amount: 50_000n },
      }),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  const retired = (type: string, key: string, source: LedgerCommand['source']): LedgerCommand =>
    ({
      type,
      idempotencyKey: key,
      occurredAt: new Date(),
      source,
      ...(source === 'BACKOFFICE' ? { createdBy: author, approvedBy: approver } : {}),
      ledgerId: fx.ledgerId,
      eventId: fx.eventId,
      currency: 'XOF',
      payload: { walletId: fx.wallet1, amount: 700n, moneyAccount: 'A-PSP-WAVE' },
    }) as unknown as LedgerCommand;

  const refusal = async (cmd: LedgerCommand): Promise<{ code: string; status: number }> => {
    const error = await tx
      .run(fx.operatorId, (client) => engine.execute(client, cmd))
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ProblemException);
    return { code: (error as ProblemException).code, status: (error as ProblemException).status };
  };

  const journal = () =>
    withOwner(async (db) => {
      const { rows } = await db.query<{ n: number; lines: number }>(
        `SELECT count(*)::int AS n, (SELECT count(*)::int FROM posting WHERE ledger_id = $1) AS lines
           FROM journal_transaction WHERE ledger_id = $1`,
        [fx.ledgerId],
      );
      return rows[0]!;
    });

  const setStates = (event: string, ledger: string) =>
    withOwner(async (db) => {
      // Amorçage seulement (propriétaire) : le garde `guard_event_status` n'ouvre que sous ce marqueur.
      await db.query(`SELECT set_config('app.event_status_change', 'on', false)`);
      await db.query('UPDATE event SET status = $2 WHERE id = $1', [fx.eventId, event]);
      await db.query(`SELECT set_config('app.event_status_change', 'off', false)`);
      await db.query('UPDATE ledger SET status = $2 WHERE id = $1', [fx.ledgerId, ledger]);
    });

  afterEach(() => setStates('LIVE', 'OPEN'));

  it.each([
    ['LIVE', 'OPEN'],
    ['CLOSING', 'CLOSING'],
    ['SETTLING', 'CLOSING'],
    ['CLOSED', 'CLOSING'],
    ['CLOSED', 'LOCKED'],
  ] as const)(
    'WALLET_REFUND et BREAKAGE_REVERSAL refusés, événement %s (grand livre %s), toute source',
    async (event, ledger) => {
      await setStates(event, ledger);
      const before = await journal();
      for (const type of ['WALLET_REFUND', 'BREAKAGE_REVERSAL'])
        for (const source of ['ONLINE', 'BACKOFFICE', 'BATCH', 'OFFLINE_SYNC'] as const)
          expect(
            await refusal(retired(type, `retired:${type}-${source}-${++seq}`, source)),
          ).toEqual({
            code: 'VALIDATION_FAILED',
            status: 422,
          });
      expect(await journal()).toEqual(before);
    },
  );

  it('grand livre LOCKED : un ADJUSTMENT du back-office n’est plus admis par la matrice', async () => {
    await setStates('CLOSED', 'LOCKED');
    const before = await journal();
    const adjustment = {
      type: 'ADJUSTMENT',
      idempotencyKey: `retired:adjust-${++seq}`,
      occurredAt: new Date(),
      source: 'BACKOFFICE',
      createdBy: author,
      approvedBy: approver,
      ledgerId: fx.ledgerId,
      eventId: fx.eventId,
      currency: 'XOF',
      payload: {
        lines: [
          { account: { code: 'A-PSP-WAVE' }, amount: 1n },
          { account: { code: 'A-BANQUE' }, amount: -1n },
        ],
      },
      metadata: { reason: 'test' },
    } as LedgerCommand;
    expect(await refusal(adjustment)).toEqual({ code: 'VALIDATION_FAILED', status: 422 });
    expect(await journal()).toEqual(before);
  });
});
