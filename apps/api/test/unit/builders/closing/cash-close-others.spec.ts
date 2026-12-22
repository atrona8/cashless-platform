// `CASH_CLOSE` par moyen « Autre » (mission RS, WP09 ; SPEC §5.3, §11.2 ; ADR-351). Constructeur
// pur.
import {
  buildCashClose,
  type CashClosePayload,
} from '../../../../src/ledger/builders/closing/cash';
import type { BuildContext, LedgerCommand } from '../../../../src/ledger/types';

const build = (payload: CashClosePayload, bearer: 'ORGANIZER' | 'OPERATOR' = 'ORGANIZER') =>
  Object.fromEntries(
    buildCashClose(
      { type: 'CASH_CLOSE', payload } as LedgerCommand<'CASH_CLOSE', CashClosePayload>,
      {
        config: {
          cashDiffBearer: bearer,
          parties: { organizerId: 'org', operatorId: 'ope', platformId: 'plt' },
        },
      } as unknown as BuildContext,
    ).map((line) => [JSON.stringify(line.account), line.amount]),
  );
const amounts = (payload: CashClosePayload, bearer?: 'ORGANIZER' | 'OPERATOR') => {
  const lines = build(payload, bearer);
  const of = (needle: string) =>
    Object.entries(lines)
      .filter(([account]) => account.includes(needle))
      .map(([, amount]) => amount);
  return { lines, of };
};

describe('CASH_CLOSE par moyen', () => {
  const base = { cashDesk: 'S1', counted: 3000n, expected: 3000n };

  it('sans `others` (ou liste vide) : les lignes d’aujourd’hui', () => {
    expect(build({ ...base, others: [] })).toEqual(build(base));
    expect(Object.values(build(base))).toEqual([3000n, -3000n]);
  });

  it('transit = compté + déclarés ; chaque compte soldé au théorique ; une seule ligne d’écart', () => {
    const { lines, of } = amounts({
      ...base,
      counted: 2900n,
      others: [
        { method: 'WAVE', expected: 4000n, declared: 3500n },
        { method: 'BANK_TRANSFER', expected: 2000n, declared: 2200n },
      ],
    });
    expect(of('A-TRANSIT')).toEqual([8600n]);
    expect(of('A-CAISSE-S1')).toEqual([-3000n]);
    expect(of('A-AUTRE-WAVE')).toEqual([-4000n]);
    expect(of('A-AUTRE-VIREMENT')).toEqual([-2000n]);
    expect(of('PERTES')).toEqual([400n]);
    expect(Object.values(lines).reduce((a, b) => a + b, 0n)).toBe(0n);
  });

  it('écarts qui se compensent : aucune ligne de pertes', () => {
    const { of } = amounts({
      ...base,
      counted: 2500n,
      others: [{ method: 'ORANGE_MONEY', expected: 1000n, declared: 1500n }],
    });
    expect(of('PERTES')).toEqual([]);
    expect(of('A-TRANSIT')).toEqual([4000n]);
    expect(of('A-AUTRE-OM')).toEqual([-1000n]);
  });

  it('espèces nulles, moyen seul : écriture admise ; tout nul : refus', () => {
    const zero = { cashDesk: 'S1', counted: 0n, expected: 0n };
    const { of } = amounts(
      { ...zero, others: [{ method: 'OTHER', expected: 700n, declared: 0n }] },
      'OPERATOR',
    );
    expect(of('A-AUTRE-DIVERS')).toEqual([-700n]);
    expect(of('PERTES')).toEqual([700n]);
    expect(() =>
      build({ ...zero, others: [{ method: 'WAVE', expected: 0n, declared: 0n }] }),
    ).toThrow('sans écriture');
    expect(() => build({ ...zero, others: [] })).toThrow();
  });

  it.each([
    { method: 'WAVE', expected: -1n, declared: 0n },
    { method: 'WAVE', expected: 0n, declared: -1n },
    { method: 'CHEQUE', expected: 1n, declared: 1n },
  ])('ligne refusée : %o', (line) => {
    expect(() => build({ ...base, others: [line as never] })).toThrow();
  });
});
