// Casse partagée selon le contrat (mission AL, WP06 ; SPEC §4.2, §5.5 ; FR-011, ADR-438) : même
// partage pour les destinations `OPERATOR` et `ORGANIZER`, arrondi en vigueur, somme conservée, et
// calculateur de clôture d'accord au franc près avec le constructeur.
import { splitShare } from '@cashless/shared-rules';
import { breakage } from '../../../src/closing/calculators/breakage';
import type { ClosingContext } from '../../../src/closing/calculators/calculator';
import { buildBreakage } from '../../../src/ledger/builders/closing';
import type { BreakageDestination, Line } from '../../../src/ledger/types';
import { command, noOfKey, scenarioConfig } from '../builders/support/scenario-lines';

const DESTINATIONS: BreakageDestination[] = ['ORGANIZER', 'OPERATOR'];
const NO = noOfKey('closing:EVT-2026:breakage');

const credits = (lines: Line[]) => {
  const of = (purpose: string) =>
    lines
      .filter((line) => 'purpose' in line.account && line.account.purpose === purpose)
      .reduce((sum, line) => sum - line.amount, 0n);
  return { organizer: of('ORG_CASSE'), operator: of('OPE_CASSE'), legal: of('LEGAL_BREAKAGE') };
};

const built = (destination: BreakageDestination, bps: bigint, amounts: bigint[]) =>
  buildBreakage(
    command(NO, { wallets: amounts.map((paid, i) => ({ walletId: `W0${i + 1}`, paid })) }),
    { config: scenarioConfig({ breakageDestination: destination, breakageOrganizerBps: bps }) },
  );

async function computed(destination: BreakageDestination, bps: bigint, amounts: bigint[]) {
  const rows = amounts.map((paid, i) => ({
    wallet_id: `W0${i + 1}`,
    purpose: 'WALLET_PAID',
    balance: String(paid),
  }));
  const ctx: ClosingContext = {
    client: { query: () => Promise.resolve({ rows }) } as never,
    eventId: 'event-1',
    operatorId: 'operator',
    organizerId: 'organizer',
    ledgerId: 'ledger-1',
    currency: 'XOF',
    config: scenarioConfig({ breakageDestination: destination, breakageOrganizerBps: bps }),
    now: new Date('2026-12-26T10:00:00Z'),
    recorded: new Map(),
  };
  const result = await breakage.compute(ctx);
  const of = (party: string) =>
    result.lines.filter((l) => l.partyId === party).reduce((sum, l) => sum + l.amount, 0n);
  return { organizer: of('organizer'), operator: of('operator'), total: result.total };
}

describe.each(DESTINATIONS)('casse, destination %s', (destination) => {
  it.each([
    // [part de l'organisateur en points de base, soldes, organisateur, prestataire]
    [8000n, [9000n, 25_500n], 27_600n, 6900n],
    [3000n, [34_500n], 10_350n, 24_150n],
    [3333n, [999n], 333n, 666n],
    [0n, [34_500n], 0n, 34_500n],
    [10_000n, [34_500n], 34_500n, 0n],
    [5000n, [1n], 1n, 0n],
    [3000n, [1n], 0n, 1n],
    [0n, [1n], 0n, 1n],
    [10_000n, [1n], 1n, 0n],
  ])('%s bps sur %s : %s et %s', async (bps, amounts, organizer, operator) => {
    const total = amounts.reduce((sum, a) => sum + a, 0n);
    const lines = built(destination, bps, amounts);
    expect(credits(lines)).toEqual({ organizer, operator, legal: 0n });
    expect([organizer, operator]).toEqual(splitShare(total, bps));
    expect(organizer + operator).toBe(total);
    expect(lines.reduce((sum, line) => sum + line.amount, 0n)).toBe(0n);
    expect(lines.every((line) => line.amount !== 0n)).toBe(true);
    expect(await computed(destination, bps, amounts)).toEqual({ organizer, operator, total });
  });
});

describe('casse, compte légal', () => {
  it('tout au compte légal, sans partage', () => {
    expect(credits(built('LEGAL_ACCOUNT', 3000n, [1000n]))).toEqual({
      organizer: 0n,
      operator: 0n,
      legal: 1000n,
    });
  });
});
