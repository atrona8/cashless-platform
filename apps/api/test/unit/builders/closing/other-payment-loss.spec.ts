// Constructeur `ADJUSTMENT`, variante « perte d'un achat Autre » (mission RS, WP10 ; ADR-351).
import {
  buildAdjustment,
  type AdjustmentPayload,
} from '../../../../src/ledger/builders/closing/backoffice';
import { BuildError, type BuildContext, type LedgerCommand } from '../../../../src/ledger/types';

const ctx = (cashDiffBearer: 'ORGANIZER' | 'OPERATOR'): BuildContext =>
  ({
    config: { cashDiffBearer, parties: { organizerId: 'org', operatorId: 'ope' } },
  }) as unknown as BuildContext;
type Command = LedgerCommand<'ADJUSTMENT', AdjustmentPayload>;
const command = (extra: Record<string, unknown> = {}): Command =>
  ({
    type: 'ADJUSTMENT',
    source: 'BACKOFFICE',
    createdBy: 'a',
    approvedBy: 'b',
    metadata: { reason: 'Paiement jamais reçu.' },
    payload: { kind: 'OTHER_PAYMENT_LOSS', amount: 700n },
    ...extra,
  }) as unknown as Command;
const shown = (bearer: 'ORGANIZER' | 'OPERATOR', c: Command = command()) =>
  buildAdjustment(c, ctx(bearer)).map((l) => [JSON.stringify(l.account), l.amount]);

describe('perte d’un achat « Autre »', () => {
  it.each([
    ['ORGANIZER', 'ORG_PERTES'],
    ['OPERATOR', 'OPE_PERTES'],
  ] as const)('payeur %s : %s au débit, A-TRANSIT au crédit', (bearer, account) => {
    const lines = shown(bearer);
    expect(lines.map((l) => l[1])).toEqual([700n, -700n]);
    expect(lines[0]![0]).toContain(account);
    expect(lines[1]![0]).toContain('A-TRANSIT');
  });

  it('le payeur vient de la configuration, jamais de la charge', () => {
    const forged = command({
      payload: { kind: 'OTHER_PAYMENT_LOSS', amount: 700n, cashDiffBearer: 'OPERATOR' },
    });
    expect(shown('ORGANIZER', forged)).toEqual(shown('ORGANIZER'));
  });

  it.each([
    ['montant nul', { payload: { kind: 'OTHER_PAYMENT_LOSS', amount: 0n } }],
    ['montant négatif', { payload: { kind: 'OTHER_PAYMENT_LOSS', amount: -1n } }],
    ['source autre', { source: 'ONLINE' }],
    ['valideur absent', { approvedBy: undefined }],
    ['valideur = auteur', { approvedBy: 'a' }],
    ['motif absent', { metadata: {} }],
  ])('%s : refusé', (_name, extra) => {
    expect(() => buildAdjustment(command(extra), ctx('ORGANIZER'))).toThrow(BuildError);
  });
});
