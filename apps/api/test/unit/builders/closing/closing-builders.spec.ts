// Constructeurs de clôture et de back-office comparés ligne à ligne au scénario de référence.
import {
  buildAdjustment,
  buildAnomalyResolution,
  buildBreakage,
  buildCashClose,
  buildCashDeposit,
  buildMerchantDebtTransfer,
  buildOperatorFee,
  operatorFeeTotal,
  buildPayoutConfirmed,
  buildPayoutFailed,
  buildPayoutInitiated,
  buildPitchFee,
  buildPlatformFee,
  buildPspSettlement,
} from '../../../../src/ledger/builders/closing';
import { feeTotal } from '../../../../src/closing/calculators/operator-fee';
import { BuildError, type BuildContext, type Line } from '../../../../src/ledger/types';
import { coded, command, expectedLines, noOfKey, scenarioConfig } from '../support/scenario-lines';

const BREAKAGE_NO = noOfKey('closing:EVT-2026:breakage');
// Le versement unique (T36) solde des droits de signes opposés : la base seule l'écrit.
const ROYALTY_BATCH_NO = noOfKey('payout-batch:2027-02-16');
const ROYALTY_PAID_NO = noOfKey('bank:PAY-1007');
const UNIQUE_FAILED_NO = noOfKey('bank:PAY-1008');
const UNIQUE_REDONE_NO = noOfKey('payout:unique:2');
const UNIQUE_PAID_NO = noOfKey('bank:PAY-1009');

const config = scenarioConfig();
const ctx: BuildContext = { config };
const TWO_PEOPLE = { createdBy: 'user-a', approvedBy: 'user-b' };

function expectBalanced(lines: Line[]): void {
  expect(lines.length).toBeGreaterThanOrEqual(2);
  expect(lines.reduce((sum, line) => sum + line.amount, 0n)).toBe(0n);
  expect(lines.every((line) => line.amount !== 0n)).toBe(true);
}

const confirmed = (no: number, amount: bigint) => () =>
  buildPayoutConfirmed(command(no, { amount, moneyAccount: 'A-BANQUE' }), ctx);

const CASES: [no: number, build: () => Line[]][] = [
  [
    24,
    () =>
      buildCashClose(
        command(24, { cashDesk: 'C1', counted: 36_800n, expected: 37_000n }, TWO_PEOPLE),
        ctx,
      ),
  ],
  [25, () => buildAnomalyResolution(command(25, { amount: 3000n }, TWO_PEOPLE), ctx)],
  [26, () => buildCashDeposit(command(26, { amount: 36_800n }), ctx)],
  [27, () => buildPspSettlement(command(27, { channel: 'WAVE', net: 19_800n }), ctx)],
  [28, () => buildPspSettlement(command(28, { channel: 'OM', net: 14_775n }), ctx)],
  [29, () => buildPspSettlement(command(29, { channel: 'CARTE', net: 29_250n }), ctx)],
  [
    33,
    () =>
      buildPitchFee(
        command(33, {
          items: [
            { participationId: 'FOOD', mode: 'DEDUCT_OR_DEBT' },
            { participationId: 'TEE', mode: 'DEDUCT_OR_DEBT' },
            { participationId: 'BAR', mode: 'PREPAID' },
          ],
        }),
        ctx,
      ),
  ],
  [
    34,
    () => buildOperatorFee(command(34, { bases: { TOPUP_AMOUNT: 100_000n, PER_MEDIA: 6n } }), ctx),
  ],
  [35, () => buildPlatformFee(command(35, { operatorFeeHt: 5085n }), ctx)],
  [
    BREAKAGE_NO,
    () =>
      buildBreakage(
        command(BREAKAGE_NO, {
          wallets: [
            { walletId: 'W01', paid: 9000n },
            { walletId: 'W02', paid: 2000n },
            { walletId: 'W03', paid: 12_500n },
            { walletId: 'W05', paid: 11_000n },
          ],
        }),
        ctx,
      ),
  ],
  [
    ROYALTY_BATCH_NO,
    () =>
      buildPayoutInitiated(
        command(
          ROYALTY_BATCH_NO,
          { payouts: [{ beneficiary: 'PLATFORM', amount: 1017n }] },
          TWO_PEOPLE,
        ),
        ctx,
      ),
  ],
  [ROYALTY_PAID_NO, confirmed(ROYALTY_PAID_NO, 1017n)],
  [
    UNIQUE_FAILED_NO,
    () =>
      buildPayoutFailed(
        command(UNIQUE_FAILED_NO, { amount: 99_608n, beneficiary: 'OPERATOR' }),
        ctx,
      ),
  ],
  [
    UNIQUE_REDONE_NO,
    () =>
      buildPayoutInitiated(
        command(
          UNIQUE_REDONE_NO,
          { payouts: [{ beneficiary: 'OPERATOR', amount: 99_608n }] },
          TWO_PEOPLE,
        ),
        ctx,
      ),
  ],
  [UNIQUE_PAID_NO, confirmed(UNIQUE_PAID_NO, 99_608n)],
];

describe('constructeurs « clôture et back-office » — scénario de référence', () => {
  it.each(CASES)('T%i : lignes identiques au scénario', (no, build) => {
    const lines = build();
    expectBalanced(lines);
    expect(coded(lines)).toEqual(expectedLines(no));
  });
});

describe('cas dédiés', () => {
  const org = (purpose: string) => ({ purpose, ownerPartyId: config.parties.organizerId });

  it('MERCHANT_DEBT_TRANSFER : dette reprise par l’organisateur', () => {
    const lines = buildMerchantDebtTransfer(
      command(
        30,
        { participationId: 'TEE', merchantBalance: -2500n },
        { type: 'MERCHANT_DEBT_TRANSFER' },
      ),
      ctx,
    );
    expectBalanced(lines);
    expect(lines).toEqual([
      { account: org('ORG_RECEIVABLE'), amount: 2500n },
      { account: { purpose: 'MERCHANT', participationId: 'TEE' }, amount: -2500n },
    ]);
    expect(() =>
      buildMerchantDebtTransfer(
        command(
          30,
          { participationId: 'TEE', merchantBalance: 100n },
          { type: 'MERCHANT_DEBT_TRANSFER' },
        ),
        ctx,
      ),
    ).toThrow(BuildError);
  });

  it('PITCH_FEE plafonné au solde du commerçant ; aucune retenue : refus', () => {
    const lines = buildPitchFee(
      command(33, {
        items: [{ participationId: 'FOOD', mode: 'DEDUCT_CAPPED', merchantBalance: 4000n }],
      }),
      ctx,
    );
    expectBalanced(lines);
    expect(lines[0]).toEqual({
      account: { purpose: 'MERCHANT', participationId: 'FOOD' },
      amount: 4000n,
    });
    expect(() =>
      buildPitchFee(command(33, { items: [{ participationId: 'FOOD', mode: 'PREPAID' }] }), ctx),
    ).toThrow(BuildError);
  });

  describe('ADJUSTMENT', () => {
    const adjustment = (lines: Line[], extra: object = {}) =>
      buildAdjustment(
        command(
          25,
          { lines },
          { type: 'ADJUSTMENT', metadata: { reason: 'correction' }, ...TWO_PEOPLE, ...extra },
        ),
        ctx,
      );
    const ok: Line[] = [
      { account: { code: 'A-BANQUE' }, amount: 500n },
      { account: org('ORG_PERTES'), amount: -500n },
    ];

    it('lignes fournies acceptées si équilibrées', () => {
      expect(adjustment(ok)).toEqual(ok);
    });
    it('déséquilibrée : refus', () => {
      expect(() => adjustment([ok[0]!, { ...ok[1]!, amount: -400n }])).toThrow(BuildError);
    });
    it('ligne nulle : refus', () => {
      expect(() => adjustment([...ok, { account: { code: 'A-TRANSIT' }, amount: 0n }])).toThrow(
        BuildError,
      );
    });
    it('auteur = valideur : refus', () => {
      expect(() => adjustment(ok, { approvedBy: 'user-a' })).toThrow(BuildError);
    });
    it('motif absent : refus', () => {
      expect(() => adjustment(ok, { metadata: {} })).toThrow(BuildError);
    });
    it('hors BACKOFFICE : refus', () => {
      expect(() => adjustment(ok, { source: 'BATCH' })).toThrow(BuildError);
    });
  });

  it('ANOMALY_RESOLUTION hors BACKOFFICE ou sans seconde personne : refus', () => {
    expect(() =>
      buildAnomalyResolution(
        command(25, { amount: 3000n }, { ...TWO_PEOPLE, source: 'BATCH' }),
        ctx,
      ),
    ).toThrow(BuildError);
    expect(() => buildAnomalyResolution(command(25, { amount: 3000n }), ctx)).toThrow(BuildError);
  });

  it('BREAKAGE vers le compte légal', () => {
    const lines = buildBreakage(
      command(BREAKAGE_NO, { wallets: [{ walletId: 'W01', paid: 9500n }] }),
      {
        config: scenarioConfig({ breakageDestination: 'LEGAL_ACCOUNT' }),
      },
    );
    expectBalanced(lines);
    expect(lines.at(-1)).toEqual({ account: { purpose: 'LEGAL_BREAKAGE' }, amount: -9500n });
  });

  it('CASH_CLOSE avec surplus : crédit du compte de pertes', () => {
    const lines = buildCashClose(
      command(24, { cashDesk: 'C1', counted: 37_300n, expected: 37_000n }),
      ctx,
    );
    expectBalanced(lines);
    expect(coded(lines)).toEqual([
      { account: 'A-TRANSIT', amount: 37_300n },
      { account: 'L-ORG-PERTES', amount: -300n },
      { account: 'A-CAISSE-C1', amount: -37_000n },
    ]);
  });

  it('CASH_CLOSE à théorique nul : surplus seul, aucune ligne de caisse', () => {
    const lines = buildCashClose(command(24, { cashDesk: 'C1', counted: 500n, expected: 0n }), ctx);
    expectBalanced(lines);
    expect(coded(lines)).toEqual([
      { account: 'A-TRANSIT', amount: 500n },
      { account: 'L-ORG-PERTES', amount: -500n },
    ]);
  });

  it('CASH_CLOSE à compté nul : manque total', () => {
    const lines = buildCashClose(
      command(24, { cashDesk: 'C1', counted: 0n, expected: 1_000n }),
      ctx,
    );
    expectBalanced(lines);
    expect(coded(lines)).toEqual([
      { account: 'L-ORG-PERTES', amount: 1_000n },
      { account: 'A-CAISSE-C1', amount: -1_000n },
    ]);
  });

  it('CASH_CLOSE : compté et théorique nuls, ou montant négatif : refus', () => {
    const close = (counted: bigint, expected: bigint) => () =>
      buildCashClose(command(24, { cashDesk: 'C1', counted, expected }), ctx);
    expect(close(0n, 0n)).toThrow(BuildError);
    expect(close(0n, 0n)).toThrow(/sans écriture/);
    expect(close(100n, -1n)).toThrow(BuildError);
    expect(close(-1n, 100n)).toThrow(BuildError);
  });

  it('OPERATOR_FEE en régularisation : sens inverse', () => {
    const lines = buildOperatorFee(
      command(34, { bases: { TOPUP_AMOUNT: 100_000n, PER_MEDIA: 6n }, regularization: true }),
      ctx,
    );
    expectBalanced(lines);
    expect(coded(lines)).toEqual(
      expectedLines(34).map((line) => ({ ...line, amount: -line.amount })),
    );
  });
});

describe('OPERATOR_FEE régularisation : plafond (OP-N141)', () => {
  const both = { TOPUP_AMOUNT: 100_000n, PER_MEDIA: 6n };
  const rules = config.operatorFees;
  const only = (basis: 'TOPUP_AMOUNT' | 'PER_MEDIA'): BuildContext => ({
    config: { ...config, operatorFees: rules.filter((r) => r.basis === basis) },
  });
  const regularize =
    (amount: bigint, bases: object, c: BuildContext = ctx) =>
    () =>
      buildOperatorFee(command(34, { bases, regularization: true, amount }), c);
  const SETS: [string, object, BuildContext][] = [
    ['PER_MEDIA seul', { PER_MEDIA: 6n }, only('PER_MEDIA')],
    ['TOPUP_AMOUNT seul', { TOPUP_AMOUNT: 100_000n }, only('TOPUP_AMOUNT')],
    ['les deux assiettes', both, ctx],
  ];

  it.each(SETS)('%s : écart = frais bruts accepté, sens inverse, équilibré', (_n, bases, c) => {
    const gross = operatorFeeTotal(c.config, bases);
    expect(gross).toBeGreaterThan(0n);
    const lines = regularize(gross, bases, c)();
    expectBalanced(lines);
    expect(lines.some((l) => l.amount === -gross)).toBe(true);
  });

  it.each(SETS)('%s : écart = frais bruts + 1 refusé (rien produit)', (_n, bases, c) => {
    const over = regularize(operatorFeeTotal(c.config, bases) + 1n, bases, c);
    expect(over).toThrow(BuildError);
    expect(over).toThrow(/supérieur aux frais bruts/);
  });

  it('écart brut + 1 : code VALIDATION_FAILED', () => {
    try {
      regularize(operatorFeeTotal(config, both) + 1n, both)();
      throw new Error('devait échouer');
    } catch (e) {
      expect((e as BuildError).code).toBe('VALIDATION_FAILED');
    }
  });

  it('écart énorme refusé', () => {
    expect(regularize(10n ** 18n, both)).toThrow(/supérieur aux frais bruts/);
  });

  it.each([{}, { TOPUP_AMOUNT: 0n, PER_MEDIA: 0n }])('bases %j : plafond zéro, refus', (b) => {
    expect(regularize(1n, b)).toThrow(/supérieur aux frais bruts/);
  });

  it('règles absentes : plafond zéro, refus', () => {
    const none: BuildContext = { config: { ...config, operatorFees: [] } };
    expect(regularize(1n, both, none)).toThrow(/supérieur aux frais bruts/);
  });

  it.each([0n, -1n])('écart %s : toujours refusé par la borne existante', (amount) => {
    expect(regularize(amount, both)).toThrow(BuildError);
    expect(regularize(amount, both)).not.toThrow(/supérieur aux frais bruts/);
  });

  it('contrôle positif : branche normale inchangée (pas de plafond)', () => {
    const lines = buildOperatorFee(command(34, { bases: both }), ctx);
    expect(coded(lines)).toEqual(expectedLines(34));
  });

  it.each(SETS)('%s : operatorFeeTotal égale feeTotal du calculateur', (_n, bases, c) => {
    const full = { TOPUP_AMOUNT: 0n, PER_MEDIA: 0n, ...bases };
    expect(operatorFeeTotal(c.config, bases)).toBe(feeTotal(c.config, full));
  });
});
