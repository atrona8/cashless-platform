// Inventaire NFR-002 côté API (mission B, ADR-302, ADR-307 ; SC-005) : plus aucune sortie d'argent d'un solde vers
// le festivalier. Quatre preuves : (1) aucune route de remboursement servie, ni dans le code des contrôleurs ;
// (2) aucune fonction de la base exécutable par un rôle `cashless_*` ne le permet ; (3) `WALLET_REFUND` et
// `BREAKAGE_REVERSAL` refusés par la base (`CL001`) et par le moteur, sans écriture ; (4) une restitution ne sort de
// la caisse que la caution. Seul chemin contenant `refund` admis : `/media/{id}/deposit/refund` (caution, C-004).
// La garde `CL001` elle-même est prouvée par `packages/ledger-sql/tests/tests_refund_removal.sql` (migration).
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Client } from 'pg';
import request from 'supertest';
import { LedgerEngineService } from '../../../src/ledger/ledger-engine.service';
import type { LedgerCommand } from '../../../src/ledger/types';
import { createTestApp } from '../../support/app';
import { APP_URL, withOwner } from '../../support/db';
import { createTestDevice, type TestDevice } from '../../support/fake-device';
import {
  createBatch,
  createMediaWorld,
  creditWallet,
  goLive,
  openCashDesk,
  openCashSession,
  ownerRows as rows,
  seedPersonalizedMedia,
  tapBody,
  type MediaWorld,
} from '../../support/media-fixtures';

const SRC = join(__dirname, '../../../src');
const ID = '00000000-0000-4000-8000-000000000000';
/** Chemins interdits (par motif sur le chemin Express, paramètres `:x`). */
const FORBIDDEN: RegExp[] = [
  /\/refund-requests/,
  /\/me\/refund-requests/,
  /\/ledgers\/:[^/]+\/late-claims/,
  /\/ledgers\/:[^/]+\/late-adjustments/,
  /\/chargebacks\/:[^/]+\/approval-requests/,
  /\/media\/:[^/]+\/cash-due-refunds/,
  /\/media\/:[^/]+\/partial-cash-refunds/,
];
const FORBIDDEN_SAMPLES: [string, string][] = [
  ['GET', '/v1/refund-requests'],
  ['POST', '/v1/refund-requests'],
  ['POST', `/v1/refund-requests/${ID}/approve`],
  ['GET', '/v1/me/refund-requests'],
  ['POST', `/v1/ledgers/${ID}/late-claims`],
  ['POST', `/v1/ledgers/${ID}/late-adjustments`],
  ['POST', `/v1/chargebacks/${ID}/approval-requests`],
  ['POST', `/v1/media/${ID}/cash-due-refunds`],
  ['POST', `/v1/media/${ID}/partial-cash-refunds`],
];
/** Seul chemin servi dont le nom contient `refund` (caution, C-004). */
const ALLOWED_REFUND = /^\/(v1\/)?media\/:[^/]+\/deposit\/refund$/;

interface RouteLayer {
  route?: { path: string; methods: Record<string, boolean> };
}

describe('NFR-002 : aucune sortie d’argent d’un solde vers le festivalier', () => {
  let w: MediaWorld;
  let app: INestApplication;

  beforeAll(async () => {
    w = await createMediaWorld();
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app.close();
  });

  describe('1. routes servies', () => {
    const served = (): { method: string; path: string }[] => {
      const express = app.getHttpAdapter().getInstance() as {
        router?: { stack: RouteLayer[] };
        _router?: { stack: RouteLayer[] };
      };
      const stack = express.router?.stack ?? express._router?.stack ?? [];
      return stack.flatMap((layer) =>
        layer.route
          ? Object.keys(layer.route.methods).map((m) => ({
              method: m.toUpperCase(),
              path: layer.route!.path,
            }))
          : [],
      );
    };

    it('le routeur est lu (garde contre un test vide)', () => {
      expect(served().length).toBeGreaterThan(100);
      expect(served().some((r) => ALLOWED_REFUND.test(r.path))).toBe(true);
    });

    it('aucun chemin interdit n’est enregistré ; seul `deposit/refund` contient « refund »', () => {
      const paths = served().map((r) => r.path);
      expect(paths.filter((path) => FORBIDDEN.some((re) => re.test(path)))).toEqual([]);
      expect(paths.filter((path) => /refund/i.test(path) && !ALLOWED_REFUND.test(path))).toEqual(
        [],
      );
    });

    it.each(FORBIDDEN_SAMPLES)(
      '%s %s : 404 (la route n’existe pas, ni 401 ni 403)',
      async (m, p) => {
        const res = await request(app.getHttpServer())
          [m.toLowerCase() as 'get' | 'post'](p)
          .set('Authorization', `Bearer ${w.operatorAdminA.token}`)
          .send({});
        expect(res.status).toBe(404);
      },
    );

    it('le code des contrôleurs (API et processus) ne déclare aucune de ces routes', () => {
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          const path = join(dir, name);
          if (statSync(path).isDirectory()) walk(path);
          else if (path.endsWith('.ts')) files.push(path);
        }
      };
      walk(SRC);
      const decorator = /@(Get|Post|Put|Patch|Delete)\(\s*['"`]([^'"`]*)['"`]/g;
      const offenders: string[] = [];
      for (const file of files) {
        const text = readFileSync(file, 'utf8');
        for (const [, , path] of text.matchAll(decorator)) {
          if (
            /refund-requests|late-claims|late-adjustments|cash-due-refunds|partial-cash-refunds/.test(
              path!,
            )
          )
            offenders.push(`${file} : ${path}`);
        }
      }
      expect(offenders).toEqual([]);
    });
  });

  describe('2. fonctions de la base', () => {
    const roles = `(SELECT rolname FROM pg_roles WHERE rolname LIKE 'cashless\\_%')`;
    const executable = `
      SELECT DISTINCT p.proname, p.prosrc
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public' AND p.prokind = 'f'
         AND EXISTS (SELECT 1 FROM ${roles} r WHERE has_function_privilege(r.rolname, p.oid, 'EXECUTE'))`;

    it('aucune fonction exécutable par un rôle cashless_* ne porte un nom de remboursement', async () => {
      const names = (await rows<{ proname: string }>(executable)).map((r) => r.proname);
      expect(names.length).toBeGreaterThan(50);
      expect(
        names.filter((n) =>
          /^(refund_cash_due|refund_request_|promote_due_refund_requests|check_late_claim)/.test(n),
        ),
      ).toEqual([]);
    });

    it('aucune ne contient WALLET_REFUND ni BREAKAGE_REVERSAL, hors post_transaction (qui les refuse)', async () => {
      const found = (await rows<{ proname: string; prosrc: string }>(executable))
        .filter((r) => r.proname !== 'post_transaction')
        .filter((r) => /WALLET_REFUND|BREAKAGE_REVERSAL/.test(r.prosrc))
        .map((r) => r.proname);
      expect(found).toEqual([]);
    });

    it('la table refund_request n’existe pas ; event_status_transition ne cite plus REFUND_WINDOW', async () => {
      expect(await rows(`SELECT to_regclass('public.refund_request')::text AS t`)).toEqual([
        { t: null },
      ]);
      expect(
        await rows(
          `SELECT count(*)::int AS n FROM event_status_transition
            WHERE from_status::text = 'REFUND_WINDOW' OR to_status::text = 'REFUND_WINDOW'`,
        ),
      ).toEqual([{ n: 0 }]);
    });
  });

  describe('3. écriture directe', () => {
    const journal = async () =>
      (
        await rows<{ n: number }>(
          `SELECT count(*)::int AS n FROM journal_transaction WHERE ledger_id = $1`,
          [w.ids.ledgerA],
        )
      )[0]!.n;

    it.each(['WALLET_REFUND', 'BREAKAGE_REVERSAL'])(
      '%s : refus CL001 par post_transaction (rôle cashless_app), aucune ligne ajoutée',
      async (type) => {
        const before = await journal();
        const db = new Client({ connectionString: APP_URL });
        await db.connect();
        try {
          await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
          const error = await db
            .query(`SELECT post_transaction($1, $2, $3, now(), 'BACKOFFICE', '[]'::jsonb)`, [
              w.ids.ledgerA,
              type,
              `direct-${type}-${randomUUID()}`,
            ])
            .then(
              () => undefined,
              (e: { code?: string }) => e,
            );
          expect(error?.code).toBe('CL001');
        } finally {
          await db.end();
        }
        expect(await journal()).toBe(before);
      },
    );

    it.each(['WALLET_REFUND', 'BREAKAGE_REVERSAL'])(
      '%s : refusé par le moteur du serveur avant toute écriture',
      async (type) => {
        const before = await journal();
        const engine = app.get(LedgerEngineService);
        const { TenantTx } = await import('../../../src/db/tenant-tx');
        const tx = app.get(TenantTx);
        const command = {
          type,
          idempotencyKey: `engine-${type}-${randomUUID()}`,
          occurredAt: new Date(),
          source: 'BACKOFFICE',
          ledgerId: w.ids.ledgerA,
          eventId: w.ids.eventA,
          currency: 'XOF',
          payload: { walletId: w.ids.walletA, amount: 100n, moneyAccount: 'A-BANQUE' },
        } as unknown as LedgerCommand;
        await expect(
          tx.run(w.ops.a, (client) => engine.execute(client, command)),
        ).rejects.toBeDefined();
        expect(await journal()).toBe(before);
      },
    );
  });

  describe('4. restitution : seule la caution sort de la caisse', () => {
    it('3 000 UV et une caution de 1 000 : 1 000 sortent de la caisse, aucun solde ne ressort', async () => {
      const post = async (device: TestDevice, path: string, body: object) =>
        request(app.getHttpServer())
          .post(path)
          .set(device.headers)
          .set('Idempotency-Key', randomUUID())
          .set(
            'X-Staff-Authorization',
            `Bearer ${await w.idp.staffToken(w.cashierA, device.deviceId)}`,
          )
          .send(body);
      let device!: TestDevice;
      let sessionId = '';
      let cashCode = '';
      let batch = '';
      await withOwner(async (db) => {
        const contract = await db.query<{ id: string }>(
          `INSERT INTO contract (operator_id, kind, counterparty_id, valid_from, offline_loss_bearer,
                                 cash_diff_bearer, breakage_organizer_bps)
           VALUES ($1, 'OPERATOR_ORGANIZER', $2, '2026-01-01', 'ORGANIZER', 'ORGANIZER', 10000) RETURNING id`,
          [w.ops.a, w.ids.organizerA],
        );
        await db.query('UPDATE event SET contract_id = $2 WHERE id = $1', [
          w.ids.eventA,
          contract.rows[0]!.id,
        ]);
        await goLive(db, w.ops.a, w.ids.eventA, w.operatorAdminA.userId);
        device = await createTestDevice(db, {
          operatorId: w.ops.a,
          eventId: w.ids.eventA,
          kind: 'TOPUP',
        });
        await openCashDesk(db, {
          operatorId: w.ops.a,
          ledgerId: w.ids.ledgerA,
          organizerId: w.ids.organizerA,
          serial: device.serial,
        });
        const session = await openCashSession(db, {
          operatorId: w.ops.a,
          deviceId: device.deviceId,
          userId: w.cashierA.userId,
        });
        sessionId = session.sessionId;
        cashCode = session.code;
        batch = await createBatch(db, {
          operatorId: w.ops.a,
          organizerId: w.ids.organizerA,
          eventId: w.ids.eventA,
          status: 'ACTIVE',
          depositAmount: 1000,
          depositMode: 'SEPARATE',
        });
      });
      const m = await withOwner(
        async (db) =>
          (
            await seedPersonalizedMedia(db, {
              operatorId: w.ops.a,
              batchId: batch,
              kmsKeyRef: w.keyRef.a,
              count: 1,
            })
          )[0]!,
      );
      const activated = await post(device, '/v1/media/activations', {
        tap: tapBody(m, 1),
        channel: 'DESK',
        occurred_at: new Date().toISOString(),
        deposit_payment: { method: 'CASH' },
      });
      expect(activated.status).toBe(201);
      const walletId = activated.body.wallet.wallet_id as string;
      await withOwner((db) =>
        creditWallet(db, {
          operatorId: w.ops.a,
          ledgerId: w.ids.ledgerA,
          walletId,
          amount: 3000,
        }),
      );
      const released = await post(device, `/v1/media/${m.id}/release`, {
        tap: tapBody(m, 2),
        refund_deposit_by: { method: 'CASH' },
        cash_session_id: sessionId,
        // ADR-411, ADR-412 : le guichet confirme la casse (les 3 000 UV payés).
        confirmed_breakage: 3000,
      });
      expect(released.status).toBe(200);
      // Écritures vers un compte d'argent (caisse, PSP, banque) pour ce bracelet, hors prise de la caution.
      const out = await rows<{ type: string; amount: string }>(
        `SELECT t.type::text, sum(p.amount)::text AS amount
           FROM journal_transaction t JOIN posting p ON p.transaction_id = t.id
           JOIN account a ON a.id = p.account_id
          WHERE (t.media_id = $1 OR t.idempotency_key LIKE '%' || $1::text || '%') AND (a.code LIKE 'A-%' OR a.code = $2) AND t.type::text <> 'DEPOSIT_TAKEN'
          GROUP BY t.type ORDER BY t.type`,
        [m.id, cashCode],
      );
      expect(out).toEqual([{ type: 'DEPOSIT_REFUNDED', amount: '-1000' }]);
      const types = await rows<{ type: string }>(
        `SELECT type::text FROM journal_transaction WHERE media_id = $1 OR idempotency_key LIKE '%' || $2::text || '%'`,
        [m.id, walletId],
      );
      expect(types.map((t) => t.type)).not.toContain('WALLET_REFUND');
      expect(await rows('SELECT wallet_spendable($1)::int AS s', [walletId])).toEqual([{ s: 0 }]);
    });
  });
});
