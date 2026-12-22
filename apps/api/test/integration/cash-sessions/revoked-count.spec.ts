// Comptage au back-office quand le terminal de la session est révoqué (mission RS, WP19 ; ADR-422, complète
// ADR-421) : sans lui, un comptage périmé laissait la session ouverte pour toujours.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import { CashWorld } from './cash-session-fixtures';

jest.setTimeout(240_000);

describe('comptage au back-office, terminal révoqué', () => {
  let cw: CashWorld;
  beforeAll(async () => {
    cw = await CashWorld.create();
  });
  afterAll(async () => {
    await cw?.close();
  });

  const countBo = (id: string, who: TestPerson, amount: number, key: string = randomUUID()) =>
    cw.bo(
      'POST',
      `/cash-sessions/${id}/counts`,
      who,
      { counted_amount: amount, counted_at: '2026-12-22T10:00:00Z' },
      key,
    );
  const counts = async (id: string) =>
    (
      await ownerRows<{ n: number }>(
        'SELECT count(*)::int AS n FROM cash_session_count WHERE cash_session_id = $1',
        [id],
      )
    )[0]!.n;
  /** Session comptée, puis vendue, puis terminal dans l'état voulu : le comptage est périmé. */
  const staleOn = async (status: 'ACTIVE' | 'SUSPENDED' | 'REVOKED') => {
    const { t, id } = await cw.ready({ expected: 1_000, counted: 1_000 });
    await cw.seedCash(t, 500);
    if (status !== 'ACTIVE') await withOwner((db) => t.setStatus(db, status));
    return { t, id };
  };

  it('révoqué : fermeture refusée, recomptage par un superviseur, fermeture par un autre', async () => {
    const { t, id } = await staleOn('REVOKED');
    expect((await cw.closeBo(id, cw.supervisor)).status).toBe(409);
    const counted = await countBo(id, cw.supervisor, 1_500);
    expect(counted.status).toBe(200);
    expect(counted.body.last_count).toMatchObject({
      counted_amount: 1_500,
      counted_by: cw.supervisor.userId,
    });
    // À l'aveugle : ni théorique ni écart.
    expect([counted.body.expected_amount, counted.body.difference]).toEqual([null, null]);
    const self = await cw.closeBo(id, cw.supervisor);
    expect([self.status, self.body.code]).toEqual([403, 'FORBIDDEN']);
    expect((await cw.closeBo(id, cw.supervisor2)).status).toBe(200);
    expect(await cw.deskBalance(t)).toBe(0);
    const audit = await ownerRows<{ actor_role: string; after: Record<string, unknown> }>(
      `SELECT actor_role, after FROM audit_log
        WHERE object_id = $1 AND action = 'CASH_SESSION_COUNTED' AND actor_id = $2`,
      [id, cw.supervisor.userId],
    );
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ actor_role: 'SUPERVISOR', after: { terminal_revoked: true } });
  });

  it.each(['ACTIVE', 'SUSPENDED'] as const)('terminal %s : 409, rien d’écrit', async (status) => {
    const { id } = await staleOn(status);
    const res = await countBo(id, cw.supervisor, 1_500);
    expect([res.status, res.body.code]).toEqual([409, 'CONFLICT_STATE']);
    expect(await counts(id)).toBe(1);
  });

  it('caissier, organisateur, autre événement, autre prestataire : refusés, rien d’écrit', async () => {
    const { id } = await staleOn('REVOKED');
    expect((await countBo(id, cw.cashier2, 1_500)).status).toBe(403);
    expect((await countBo(id, cw.w.organizerAdminA, 1_500)).status).toBe(403);
    expect((await countBo(id, cw.supervisorOfB, 1_500)).status).toBe(404);
    expect((await countBo(id, cw.supervisorOp2, 1_500)).status).toBe(404);
    expect((await countBo(randomUUID(), cw.supervisor, 1_500)).status).toBe(404);
    expect(await counts(id)).toBe(1);
  });

  it('même clé : un seul comptage ; jeton de guichet seul ou terminal sans personne : 401', async () => {
    const { t, id } = await staleOn('REVOKED');
    const key = randomUUID();
    const first = await countBo(id, cw.supervisor, 1_500, key);
    const again = await countBo(id, cw.supervisor, 1_500, key);
    expect([first.status, again.status]).toEqual([200, 200]);
    expect(await counts(id)).toBe(2);
    const body = { counted_amount: 1, counted_at: '2026-12-22T10:00:00Z' };
    const path = `/cash-sessions/${id}/counts`;
    const staff = await cw.bo('POST', path, cw.supervisor, body, randomUUID(), {
      'x-staff-authorization': `Bearer ${cw.supervisor.token}`,
    });
    expect(staff.status).toBe(401);
    expect((await cw.term(t, 'POST', path, null, body)).status).toBe(401);
    expect(await counts(id)).toBe(2);
  });
});
