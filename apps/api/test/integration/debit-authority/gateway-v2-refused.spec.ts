// Bascule vers une passerelle refusée (mission A, lot WP03 ; FR-002, FR-003, NFR-002, SC-002 ; ADR-304, ADR-308 ;
// interfaces.md §2.1 et §2.2). Prestataire neuf, interrupteur jamais ouvert : `422 GATEWAY_V2_ONLY` en amont, sans
// aucun effet ; la défense de dernier rang (CL070 de la base) se traduit par la même réponse.
import { randomUUID } from 'node:crypto';
import { mapSqlState } from '../../../src/errors/sqlstate-map';
import { APP_URL, connect, withOwner } from '../../support/db';
import { openGatewayV2 } from '../../support/edge-fixtures';
import { ownerRows } from '../../support/media-fixtures';
import { DebitWorld } from './debit-authority-world';

jest.setTimeout(240_000);

describe('passerelle reportée en V2 : bascule vers EDGE refusée (mission A, WP03)', () => {
  let dw: DebitWorld;
  beforeAll(async () => {
    dw = await DebitWorld.create({ openGateway: false });
  });
  afterAll(async () => {
    await dw?.close();
  });

  const admin = () => dw.pw.w.operatorAdminA;
  const operator = () => dw.pw.w.ops.a;
  const count = (sql: string, params: unknown[]) =>
    ownerRows<{ n: number }>(sql, params).then((r) => r[0]!.n);
  const effects = async () => ({
    handovers: (await dw.handovers()).length,
    audits: await count(
      `SELECT count(*)::int AS n FROM audit_log WHERE operator_id = $1 AND action LIKE 'EDGE_AUTHORITY_%'`,
      [operator()],
    ),
    approvals: await count(
      `SELECT count(*)::int AS n FROM approval_request WHERE operator_id = $1`,
      [operator()],
    ),
    exposed: await count(
      `SELECT count(*)::int AS n FROM device_refresh_token WHERE operator_id = $1 AND edge_exposed`,
      [operator()],
    ),
  });

  it('interrupteur fermé : 422 GATEWAY_V2_ONLY, aucun effet (NFR-002), autorité CENTRAL et même époque', async () => {
    const gateway = await dw.gateway();
    const before = await dw.authority();
    const effectsBefore = await effects();
    const res = await dw.change(admin(), {
      target: 'EDGE',
      reason: 'Coupure réseau',
      edge_gateway_id: gateway.id,
    });
    expect([res.status, res.body.code]).toEqual([422, 'GATEWAY_V2_ONLY']);
    // Le refus vient du service, en amont (son détail), et non de la garde de la base traduite plus bas.
    expect(res.body.detail).toContain('bascule vers EDGE refusée');
    expect(await effects()).toEqual(effectsBefore);
    expect(await dw.authority()).toEqual(before);
    expect(before.debit_authority).toBe('CENTRAL');
  });

  it('un appelant sans le rôle exigé reçoit le refus de droit d’avant, pas 422', async () => {
    const gateway = await dw.gateway();
    const res = await dw.change(dw.operatorAdminB, {
      target: 'EDGE',
      reason: 'Coupure réseau',
      edge_gateway_id: gateway.id,
    });
    expect(res.status).not.toBe(422);
    expect([403, 404]).toContain(res.status);
  });

  it('la lecture répond toujours CENTRAL', async () => {
    const res = await dw.read(admin());
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ authority: 'CENTRAL', edge_gateway_id: null });
  });

  it('défense de dernier rang : edge_grant_authority par cashless_app, interrupteur fermé, lève CL070 → 422', async () => {
    const gateway = await dw.gateway();
    const db = await connect(APP_URL);
    let sqlstate = '';
    try {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [operator()]);
      await db.query('SELECT * FROM edge_grant_authority($1, $2, $3)', [
        dw.ledger,
        gateway.id,
        randomUUID(),
      ]);
    } catch (error) {
      sqlstate = (error as { code: string }).code;
    } finally {
      await db.end();
    }
    expect(sqlstate).toBe('CL070');
    expect(mapSqlState(sqlstate)).toMatchObject({ code: 'GATEWAY_V2_ONLY', status: 422 });
    expect((await dw.authority()).debit_authority).toBe('CENTRAL');
  });

  it('même prestataire, interrupteur ouvert ensuite par le propriétaire : la bascule passe', async () => {
    const gateway = await dw.gateway();
    await withOwner((owner) => openGatewayV2(owner, operator()));
    const res = await dw.change(admin(), {
      target: 'EDGE',
      reason: 'Coupure réseau',
      edge_gateway_id: gateway.id,
    });
    expect(res.status).toBe(202);
  });
});
