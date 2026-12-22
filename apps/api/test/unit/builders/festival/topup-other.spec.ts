// Mission RS (WP08) : achat « Autre » au guichet (`TOPUP_OTHER`, ADR-351) et seuils au catalogue.
import {
  buildTopupOther,
  OTHER_METHOD_SUFFIXES,
} from '../../../../src/ledger/builders/festival/topup';
import { findViolations } from '../../../../src/configuration/bounds-validator';
import { settingOf } from '../../../../src/configuration/settings-catalog';
import { BuildError, type BuildContext } from '../../../../src/ledger/types';
import { command, scenarioConfig } from '../support/scenario-lines';

const ctx = (fundsModel: BuildContext['fundsModel']): BuildContext => ({
  config: scenarioConfig(),
  fundsModel,
});
const build = (otherMethod: string, context = ctx('PLATFORM'), amount = 7_000n) =>
  buildTopupOther(
    command(4, { walletId: 'W04', otherMethod, amount }, { type: 'TOPUP_OTHER' }) as never,
    context,
  );

describe('TOPUP_OTHER', () => {
  it('cinq moyens, un compte chacun ; C-CONVERSION soldé ; équilibré', () => {
    expect(OTHER_METHOD_SUFFIXES).toEqual({
      WAVE: 'WAVE',
      ORANGE_MONEY: 'OM',
      CARD_TPE: 'TPE',
      BANK_TRANSFER: 'VIREMENT',
      OTHER: 'DIVERS',
    });
    for (const [method, suffix] of Object.entries(OTHER_METHOD_SUFFIXES)) {
      expect(build(method).map((l) => [l.account, l.amount])).toEqual([
        [{ code: `A-AUTRE-${suffix}` }, 7_000n],
        [{ code: 'C-CONVERSION' }, -7_000n],
        [{ code: 'C-CONVERSION' }, 7_000n],
        [{ purpose: 'WALLET_PAID', walletId: 'W04' }, -7_000n],
      ]);
    }
  });

  it('LEGACY, moyen inconnu ou montant nul : refusé', () => {
    expect(() => build('WAVE', ctx('LEGACY'))).toThrow(BuildError);
    expect(() => build('MTN')).toThrow(BuildError);
    expect(() => build('WAVE', ctx('PLATFORM'), 0n)).toThrow(BuildError);
  });
});

describe('seuils « Autre » au catalogue', () => {
  it.each([
    ['other_payment_proof_threshold', 10000],
    ['other_payment_supervisor_threshold', 50000],
  ])('%s : défaut, plafond du prestataire', (key, value) => {
    expect(settingOf(key)).toMatchObject({ default: value, cappedBy: `${key}_cap` });
    expect(settingOf(`${key}_cap`)).toMatchObject({ default: value, levels: ['OPERATOR'] });
    const check = (requested: number) =>
      findViolations(
        { [key]: requested },
        {
          level: 'EVENT',
          resolved: {
            [`${key}_cap`]: {
              value,
              level: null,
              version: null,
              config_version_id: null,
              provisional: false,
            },
          },
        },
      );
    expect(check(0)).toEqual([]);
    expect(check(value)).toEqual([]);
    expect(check(value + 1)).toMatchObject([{ rule: `operator.${key}_cap` }]);
  });
});
