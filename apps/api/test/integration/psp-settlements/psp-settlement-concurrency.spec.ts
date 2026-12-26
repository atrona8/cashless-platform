// Concurrence du virement PSP (NFR-004, mission MU, WP10). A jouer seule, en série.
import { randomUUID } from 'node:crypto';
import { ownerRows } from '../../support/media-fixtures';
import {
  balance,
  createSettlementWorld,
  decide,
  fundPsp,
  order,
  pending,
  requestSettlement,
  settlementCount,
  type SettlementWorld,
} from './psp-settlement-fixtures';

jest.setTimeout(300_000);

describe('virement PSP : exécution unique sous concurrence', () => {
  let s: SettlementWorld;

  beforeAll(async () => {
    s = await createSettlementWorld();
    await fundPsp(s, 100_000);
  });
  afterAll(async () => {
    await s.app.close();
  });

  const settlements = async (ids: string[]) =>
    (
      await ownerRows<{ n: number }>(
        'SELECT count(*)::int AS n FROM psp_settlement WHERE approval_request_id = ANY($1)',
        [ids],
      )
    )[0]!.n;
  const statuses = async (ids: string[]) =>
    (
      await ownerRows<{ status: string }>(
        'SELECT status FROM approval_request WHERE id = ANY($1) ORDER BY status',
        [ids],
      )
    ).map((r) => r.status);

  it('NFR-004 : 20 approbations simultanées du même virement, exactement 1 écriture', async () => {
    const id = await pending(s, 1_000);
    const before = await settlementCount(s);
    const results = await Promise.all(Array.from({ length: 20 }, () => decide(s, s.admin2, id)));
    expect(results.filter((r) => r.status === 200 && r.body.status === 'EXECUTED')).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(19);
    expect(await settlementCount(s)).toBe(before + 1);
    expect(await settlements([id])).toBe(1);
  });

  it('20 envois simultanés d’une même clé : une écriture, aucune erreur serveur', async () => {
    const id = await pending(s, 1_000);
    const before = await settlementCount(s);
    const key = randomUUID();
    const results = await Promise.all(
      Array.from({ length: 20 }, () => decide(s, s.admin2, id, 'approve', key)),
    );
    expect(results.filter((r) => r.status >= 500)).toEqual([]);
    expect(await settlementCount(s)).toBe(before + 1);
  });

  it('deux demandes de même référence approuvées ensemble : une seule réussit', async () => {
    const before = await settlementCount(s);
    for (let round = 0; round < 5; round += 1) {
      const reference = `VIR-PARALLELE-${round}`;
      const ids = [
        await pending(s, 500, reference),
        await pending(s, 500, reference.toLowerCase()),
      ];
      const results = await Promise.all(ids.map((id) => decide(s, s.admin2, id)));
      expect(results.map((r) => r.status)).toEqual([200, 200]);
      expect(await statuses(ids)).toEqual(['EXECUTED', 'FAILED']);
      expect(results.find((r) => r.body.status === 'FAILED')!.body.failure_code).toBe(
        'CONFLICT_STATE',
      );
    }
    expect(await settlementCount(s)).toBe(before + 5);
  });

  it('même référence demandée en parallèle : deux demandes, une seule écriture', async () => {
    const body = order(500, 'VIR-DEMANDES');
    const asked = await Promise.all([
      requestSettlement(s, s.admin1, body),
      requestSettlement(s, s.admin1, body),
    ]);
    expect(asked.map((r) => r.status)).toEqual([202, 202]);
    const ids = asked.map((r) => String(r.body.approval_request_id));
    await Promise.all(ids.map((id) => decide(s, s.admin2, id)));
    expect(await statuses(ids)).toEqual(['EXECUTED', 'FAILED']);
    expect(await settlements(ids)).toBe(1);
  });

  it('somme de deux virements au-delà du solde : un seul passe, jamais sous zéro', async () => {
    for (let round = 0; round < 5; round += 1) {
      const psp = await balance(s, 'A-PSP-WAVE');
      const amount = Math.floor(psp / 2) + 1;
      const ids = [await pending(s, amount), await pending(s, amount)];
      const results = await Promise.all(ids.map((id) => decide(s, s.admin2, id)));
      expect(results.map((r) => r.status)).toEqual([200, 200]);
      expect(await statuses(ids)).toEqual(['EXECUTED', 'FAILED']);
      expect(results.find((r) => r.body.status === 'FAILED')!.body.failure_code).toBe(
        'INSUFFICIENT_FUNDS',
      );
      expect(await balance(s, 'A-PSP-WAVE')).toBe(psp - amount);
      await fundPsp(s, amount);
    }
  });
});
