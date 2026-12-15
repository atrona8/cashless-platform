// Réglages de remboursement retirés (ADR-302, ADR-307 ; FR-005, C-004) : chacun est refusé comme clé inconnue du
// catalogue à l'écriture de configuration, à tout niveau ; ceux de la caution restent acceptés.
import { findViolations } from '../../../src/configuration/bounds-validator';
import { settingOf, type ConfigLevel } from '../../../src/configuration/settings-catalog';

const REMOVED: [string, unknown][] = [
  ['refund_policy', { open: true, fee_amount: 0, minimum_amount: 0, channels: ['CASH'] }],
  ['cash_partial_refund_allowed', true],
  ['cash_partial_refund_enabled', true],
  ['refund_deadline', '2027-01-30T06:00:00Z'],
  ['refund_new_number_max', 50000],
  ['refund_new_number_hold_hours', 48],
];
const LEVELS: ConfigLevel[] = ['PLATFORM', 'OPERATOR', 'ORGANIZER', 'EVENT'];

describe('réglages de remboursement retirés du catalogue', () => {
  it.each(REMOVED)('%s : absent du catalogue', (key) => {
    expect(settingOf(key)).toBeUndefined();
  });

  it.each(REMOVED.flatMap(([key, value]) => LEVELS.map((level) => [key, value, level] as const)))(
    '%s refusé à l’écriture (niveau %s)',
    (key, value, level) => {
      expect(findViolations({ [key]: value }, { level })).toMatchObject([
        { field: key, rule: 'catalog.unknown_key', source: 'catalog' },
      ]);
    },
  );

  it('deposit_cash_return_single_max (événement) et son maximum (prestataire) restent acceptés : caution (C-004)', () => {
    expect(findViolations({ deposit_cash_return_single_max: 80000 }, { level: 'EVENT' })).toEqual(
      [],
    );
    expect(
      findViolations({ deposit_cash_return_single_max_cap: 100000 }, { level: 'OPERATOR' }),
    ).toEqual([]);
  });
});
