// FR-006 : casse selon la destination du profil de législation (`NONE` n'existe plus), par le moteur réel.
import { createClosingWorld } from './closing-world';

jest.setTimeout(300_000);

describe('FR-006 : casse selon la destination du profil de législation', () => {
  const cases = [
    ['OPERATOR', { OPE_CASSE: '34500' }],
    ['LEGAL_ACCOUNT', { LEGAL_BREAKAGE: '34500' }],
  ] as const;
  it.each(cases)('%s', async (destination, expected) => {
    const w = await createClosingWorld();
    try {
      await w.tamper(
        'jurisdiction_profile',
        `UPDATE jurisdiction_profile SET breakage_destination = $2 WHERE id = $1`,
        [w.fx.jurisdictionId, destination],
      );
      if (destination === 'LEGAL_ACCOUNT')
        // Le compte légal est créé à l'ouverture du grand livre selon le profil ; ici il est posé après coup.
        await w.owner(
          `INSERT INTO account (operator_id, ledger_id, code, family, purpose, normal_side, allow_negative)
           VALUES ($1, $2, 'L-LEGAL-CASSE', 'CLAIM', 'LEGAL_BREAKAGE', 'C', false)`,
          [w.fx.parties.OPE, w.fx.ledgerId],
        );
      await w.toSettling();
      const res = await w.post('/closing-steps/BREAKAGE');
      expect([res.status, res.body.detail]).toEqual([200, undefined]);
      expect(res.body.status).toBe('DONE');
      const rows = await w.owner<{ purpose: string; v: string }>(
        `SELECT a.purpose, sum(-p.amount)::text AS v FROM posting p JOIN account a ON a.id = p.account_id
          WHERE p.ledger_id = $1 AND a.purpose IN ('ORG_CASSE', 'OPE_CASSE', 'LEGAL_BREAKAGE')
          GROUP BY a.purpose`,
        [w.fx.ledgerId],
      );
      expect(Object.fromEntries(rows.map((r) => [r.purpose, r.v]))).toEqual(expected);
    } finally {
      // Le profil de législation du pays de fixture est partagé par tous les mondes : le remettre.
      await w.tamper(
        'jurisdiction_profile',
        `UPDATE jurisdiction_profile SET breakage_destination = 'ORGANIZER' WHERE id = $1`,
        [w.fx.jurisdictionId],
      );
      await w.close();
    }
  });
});
