// Versement initié en modèle PLATFORM (mission J, ADR-313, WP07 ; T031). Constat : aucun chemin de production
// n'appelle `buildPayoutInitiated` pour un versement : `create_payout_batch` (0108) construit ses lignes en SQL, avec
// le même schéma (un débit par compte de droit soldé, crédit du total sur `L-VERS-ENCOURS`). Le constructeur n'est
// donc pas modifié ; ce test fige la forme attendue du versement unique et sa cohérence avec le SQL.
import { buildPayoutInitiated } from '../../../../src/ledger/builders/closing';
import { BuildError, type BuildContext } from '../../../../src/ledger/types';
import { coded, command, scenarioConfig } from '../support/scenario-lines';

const PAYOUT_BATCH_NO = 1;
const ctx: BuildContext = { config: scenarioConfig(), fundsModel: 'PLATFORM' };

describe('PAYOUT_INITIATED en modèle PLATFORM', () => {
  it('une ligne de débit par droit soldé, crédit du total sur L-VERS-ENCOURS', () => {
    const lines = coded(
      buildPayoutInitiated(
        command(PAYOUT_BATCH_NO, {
          payouts: [
            { beneficiary: { participationId: 'MCH-1' }, amount: 12_000n },
            { beneficiary: { participationId: 'MCH-2' }, amount: 8_000n },
            { beneficiary: 'ORGANIZER', amount: 5_000n },
            { beneficiary: 'OPERATOR', amount: 1_500n },
          ],
        }),
        ctx,
      ),
    );
    expect(lines.map((l) => l.amount)).toEqual([12_000n, 8_000n, 5_000n, 1_500n, -26_500n]);
    expect(lines.slice(0, 4).map((l) => l.account)).toEqual([
      'L-MCH-MCH-1',
      'L-MCH-MCH-2',
      'L-ORG-VERS',
      'L-OPE-VERS',
    ]);
    expect(lines[4]!.account).toBe('L-VERS-ENCOURS');
    expect(lines.reduce((sum, l) => sum + l.amount, 0n)).toBe(0n);
  });

  it('la plateforme se paie à part (L-PLT-VERS) ; le constructeur refuse un droit négatif ou nul', () => {
    const lines = coded(
      buildPayoutInitiated(
        command(PAYOUT_BATCH_NO, { payouts: [{ beneficiary: 'PLATFORM', amount: 900n }] }),
        ctx,
      ),
    );
    expect(lines.map((l) => [l.account, l.amount])).toEqual([
      ['L-PLT-VERS', 900n],
      ['L-VERS-ENCOURS', -900n],
    ]);
    // Les lignes de crédit d'une créance retenue (P3) ne sont écrites que par la base : le constructeur,
    // inutilisé en production pour ce type, reste strictement positif.
    expect(() =>
      buildPayoutInitiated(
        command(PAYOUT_BATCH_NO, { payouts: [{ beneficiary: 'OPERATOR', amount: -300n }] }),
        ctx,
      ),
    ).toThrow(BuildError);
  });
});
