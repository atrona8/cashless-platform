// Mission J (WP05) : achats d'UV par `C-CONVERSION` en modèle PLATFORM (ADR-313) ; lignes LEGACY figées.
import { buildTopup, buildTopupCash } from '../../../../src/ledger/builders/festival/topup';
import { buildDeskDebtToOperator } from '../../../../src/ledger/builders/closing/cash';
import { BuildError, type BuildContext, type Line } from '../../../../src/ledger/types';
import { command, scenarioConfig } from '../support/scenario-lines';

const ctx = (fundsModel: BuildContext['fundsModel'], overrides = {}): BuildContext => ({
  config: scenarioConfig(overrides),
  fundsModel,
});
const topup = (context: BuildContext, amount = 20_000n): Line[] =>
  buildTopup(command(1, { walletId: 'W01', channel: 'WAVE', amount }), context);
const topupCash = (context: BuildContext, amount = 10_000n): Line[] =>
  buildTopupCash(command(4, { walletId: 'W04', cashDesk: 'C1', amount }), context);

/** Lignes lisibles : `code`, ou `purpose@titulaire`, ou `WALLET_PAID:<portefeuille>` (comptes de frais hors scénario). */
const parties = scenarioConfig().parties;
const ownerName = (id: string): string =>
  id === parties.operatorId ? 'OPERATOR' : id === parties.organizerId ? 'ORGANIZER' : id;
function coded(lines: Line[]): { account: string; amount: bigint }[] {
  return lines.map(({ account, amount }) => ({
    account:
      'code' in account
        ? account.code
        : account.walletId
          ? `${account.purpose}:${account.walletId}`
          : `${account.purpose}@${ownerName(account.ownerPartyId ?? '')}`,
    amount,
  }));
}

const sum = (lines: Line[]): bigint => lines.reduce((total, line) => total + line.amount, 0n);
/** Solde net de `C-CONVERSION` dans les lignes. */
const conversionNet = (lines: Line[]): bigint =>
  sum(lines.filter((line) => 'code' in line.account && line.account.code === 'C-CONVERSION'));
const walletCredit = (lines: Line[]): bigint =>
  -sum(lines.filter((line) => 'purpose' in line.account && line.account.purpose === 'WALLET_PAID'));
const conversionDebit = (lines: Line[]): bigint =>
  lines
    .filter((l) => 'code' in l.account && l.account.code === 'C-CONVERSION' && l.amount > 0n)
    .reduce((total, line) => total + line.amount, 0n);

describe('TOPUP en modèle PLATFORM : conversion par C-CONVERSION', () => {
  it('frais payés par le prestataire : le montant entier est converti, les frais restent à part', () => {
    const lines = topup(ctx('PLATFORM', { pspFeeBearer: 'OPERATOR' }));
    expect(coded(lines)).toEqual([
      { account: 'A-PSP-WAVE', amount: 20_000n },
      { account: 'C-CONVERSION', amount: -20_000n },
      { account: 'C-CONVERSION', amount: 20_000n },
      { account: 'WALLET_PAID:W01', amount: -20_000n },
      { account: 'OPE_FPSP@OPERATOR', amount: 200n },
      { account: 'A-PSP-WAVE', amount: -200n },
    ]);
  });

  it('frais payés par l’organisateur : même conversion, frais sur le compte de l’organisateur', () => {
    const lines = topup(ctx('PLATFORM', { pspFeeBearer: 'ORGANIZER' }));
    expect(coded(lines)).toEqual([
      { account: 'A-PSP-WAVE', amount: 20_000n },
      { account: 'C-CONVERSION', amount: -20_000n },
      { account: 'C-CONVERSION', amount: 20_000n },
      { account: 'WALLET_PAID:W01', amount: -20_000n },
      { account: 'ORG_FPSP@ORGANIZER', amount: 200n },
      { account: 'A-PSP-WAVE', amount: -200n },
    ]);
  });

  it('frais payés par le festivalier : seul le net est converti, les frais ne passent pas par C-CONVERSION', () => {
    const lines = topup(ctx('PLATFORM', { pspFeeBearer: 'CUSTOMER' }));
    expect(coded(lines)).toEqual([
      { account: 'A-PSP-WAVE', amount: 20_000n },
      { account: 'C-CONVERSION', amount: -19_800n },
      { account: 'C-CONVERSION', amount: 19_800n },
      { account: 'WALLET_PAID:W01', amount: -19_800n },
      { account: 'ORG_FFEST@ORGANIZER', amount: -169n },
      { account: 'ORG_TAX@ORGANIZER', amount: -31n },
    ]);
  });

  it.each(['ORGANIZER', 'OPERATOR', 'CUSTOMER'] as const)(
    'payeur %s : somme nulle, C-CONVERSION net nul, crédit du portefeuille = débit de C-CONVERSION',
    (pspFeeBearer) => {
      const platform = topup(ctx('PLATFORM', { pspFeeBearer }));
      const legacy = topup(ctx('LEGACY', { pspFeeBearer }));
      expect(sum(platform)).toBe(0n);
      expect(conversionNet(platform)).toBe(0n);
      expect(conversionDebit(platform)).toBe(walletCredit(platform));
      // Le montant crédité au portefeuille ne change pas avec le modèle.
      expect(walletCredit(platform)).toBe(walletCredit(legacy));
    },
  );

  it('recharge en espèces : caisse, conversion, portefeuille', () => {
    const lines = topupCash(ctx('PLATFORM'));
    expect(coded(lines)).toEqual([
      { account: 'A-CAISSE-C1', amount: 10_000n },
      { account: 'C-CONVERSION', amount: -10_000n },
      { account: 'C-CONVERSION', amount: 10_000n },
      { account: 'WALLET_PAID:W04', amount: -10_000n },
    ]);
    expect(sum(lines)).toBe(0n);
    expect(conversionNet(lines)).toBe(0n);
    expect(conversionDebit(lines)).toBe(walletCredit(lines));
  });

  it('un achat de 0 reste refusé', () => {
    expect(() => topup(ctx('PLATFORM'), 0n)).toThrow(BuildError);
    expect(() => topupCash(ctx('PLATFORM'), 0n)).toThrow(BuildError);
  });
});

describe('TOPUP en modèle LEGACY : lignes figées (instantané écrit en dur)', () => {
  it('PSP, frais payés par le prestataire', () => {
    expect(coded(topup(ctx('LEGACY', { pspFeeBearer: 'OPERATOR' })))).toEqual([
      { account: 'A-PSP-WAVE', amount: 20_000n },
      { account: 'WALLET_PAID:W01', amount: -20_000n },
      { account: 'OPE_FPSP@OPERATOR', amount: 200n },
      { account: 'A-PSP-WAVE', amount: -200n },
    ]);
  });

  it('PSP, frais payés par le festivalier', () => {
    expect(coded(topup(ctx('LEGACY', { pspFeeBearer: 'CUSTOMER' })))).toEqual([
      { account: 'A-PSP-WAVE', amount: 20_000n },
      { account: 'WALLET_PAID:W01', amount: -19_800n },
      { account: 'ORG_FFEST@ORGANIZER', amount: -169n },
      { account: 'ORG_TAX@ORGANIZER', amount: -31n },
    ]);
  });

  it('espèces', () => {
    expect(coded(topupCash(ctx('LEGACY')))).toEqual([
      { account: 'A-CAISSE-C1', amount: 10_000n },
      { account: 'WALLET_PAID:W04', amount: -10_000n },
    ]);
  });
});

describe('DESK_DEBT_TO_OPERATOR : lignes exactes (la base n’impose que le BACKOFFICE à deux personnes)', () => {
  const build = (amount: bigint): Line[] =>
    buildDeskDebtToOperator(
      command(31, { amount }, { type: 'DESK_DEBT_TO_OPERATOR' }),
      ctx('PLATFORM'),
    );

  it('débit des pertes du prestataire, crédit de A-TRANSIT, rien d’autre', () => {
    const config = scenarioConfig();
    expect(build(7_500n)).toEqual([
      {
        account: { purpose: 'OPE_PERTES', ownerPartyId: config.parties.operatorId },
        amount: 7_500n,
      },
      { account: { code: 'A-TRANSIT' }, amount: -7_500n },
    ]);
  });

  it('montant nul ou négatif refusé', () => {
    expect(() => build(0n)).toThrow(BuildError);
    expect(() => build(-1n)).toThrow(BuildError);
  });
});
