// Justificatif d'un versement refait après un échec (mission MU, ADR-431 ; OP-N389) : la route lit
// la vue de détail `operator_payout_justification_detail`. Après un puis deux échecs, le
// prestataire et la plateforme gardent le détail par compte au lieu de la seule ligne recréditée
// (`L-OPE-VERS`), et le total reste le montant du versement.
import { randomUUID } from 'node:crypto';
import type { TestingModule } from '@nestjs/testing';
import {
  PAYOUT_DUE_INTERVAL_MS,
  PayoutDueWorker,
} from '../../../src/processes/controls/payout-due.worker';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import { send, type TerminalResponse } from '../../support/test-terminal';
import { startMaintenance, useMaintenanceEnv } from '../controls/ops-harness';
import { PlatformWorld, settleEvent } from '../platform-conversion/platform-fixtures';

jest.setTimeout(280_000);

describe('justificatif après un échec de versement (ADR-431)', () => {
  let x: PlatformWorld;
  let maintenance: TestingModule;
  let restoreEnv: () => void;
  let ledger = '';
  let admin1: TestPerson;
  let admin2: TestPerson;
  let operator1: TestPerson;

  beforeAll(async () => {
    x = await PlatformWorld.create();
    ledger = x.p.ledgerId;
    const { w } = x;
    admin1 = w.platformAdmin;
    operator1 = w.operatorAdminA;
    await withOwner(async (db) => {
      admin2 = await w.idp.createPerson(db, {
        operatorId: null,
        roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
      });
    });
    // Droit du prestataire amorcé par un ajustement à deux personnes.
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
      await db.query(
        `SELECT post_transaction($1, 'ADJUSTMENT', $2, clock_timestamp(), 'BACKOFFICE',
           jsonb_build_array(
             jsonb_build_object('account_id', (SELECT id FROM account
                WHERE ledger_id = $1 AND code = 'S-ATTENTE'), 'amount', 700),
             jsonb_build_object('account_id', (SELECT id FROM account
                WHERE ledger_id = $1 AND code = 'L-OPE-CASSE'), 'amount', -700)),
           NULL, NULL, $3, $4)`,
        [ledger, `retry:${randomUUID()}`, operator1.userId, w.organizerAdminA.userId],
      );
    });
    await settleEvent(w.ops.a, x.p.eventId, operator1.userId);
    restoreEnv = useMaintenanceEnv();
    maintenance = await startMaintenance();
  });
  afterAll(async () => {
    await maintenance?.close();
    restoreEnv?.();
    await x.close();
  });

  const call = (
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

  let passes = 0;

  /** Le travail planifié prépare le versement suivant ; rend son identifiant. */
  async function prepare(): Promise<string> {
    // Le travail passe tous les quarts d'heure : chaque appel se place après l'échéance précédente.
    passes += 1;
    const later = Date.now() + passes * (PAYOUT_DUE_INTERVAL_MS + 1);
    await maintenance.get(PayoutDueWorker, { strict: false }).runOnce(later);
    const rows = await ownerRows<{ id: string }>(
      `SELECT id FROM payout WHERE ledger_id = $1 AND status = 'PREPARED'`,
      [ledger],
    );
    expect(rows).toHaveLength(1);
    return rows[0]!.id;
  }

  async function fail(payout: string): Promise<void> {
    const path = `/payouts/${payout}`;
    expect((await call('POST', `${path}/validation`, admin1)).status).toBe(200);
    const entered = await call('POST', `${path}/confirm`, admin1, {
      outcome: 'FAILED',
      failure_reason: 'Compte fermé',
    });
    expect(entered.status).toBe(200);
    const done = await call('POST', `${path}/result-validation`, admin2, {
      result_entry_no: entered.body.result_entry_no,
    });
    expect(done.body.status).toBe('FAILED');
  }

  async function expectDetail(payout: string): Promise<void> {
    for (const who of [operator1, admin1]) {
      const res = await call(
        'GET',
        `/ledgers/${ledger}/operator-payout-justification?payout_id=${payout}`,
        who,
      );
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(700);
      expect(res.body.lines).toEqual([
        expect.objectContaining({ account_code: 'L-OPE-CASSE', amount: 700 }),
      ]);
    }
  }

  it('après un puis deux échecs, prestataire et plateforme lisent le détail', async () => {
    const first = await prepare();
    await expectDetail(first);
    await fail(first);
    const second = await prepare();
    await expectDetail(second);
    await fail(second);
    await expectDetail(await prepare());
  });
});
