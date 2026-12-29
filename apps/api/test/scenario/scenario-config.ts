// ConfigResolver du scénario : paramètres de scenario_reference.json, taux convertis en points de base depuis leur
// texte (jamais relus en flottant, research R-09). La lecture des paramètres est celle des tests des constructeurs
// (test/unit/builders/support/scenario-lines.ts) ; seules changent les clés réelles des participations et des parties.
import type { ConfigResolver } from '../../src/ledger/ports/config-resolver';
import type { ResolvedConfig } from '../../src/ledger/types';
import { scenarioConfig } from '../unit/builders/support/scenario-lines';
import type { ScenarioFeeRuleIds, ScenarioFixture } from './fixture';

export function scenarioResolvedConfig(fx: ScenarioFixture): ResolvedConfig {
  const symbolic = scenarioConfig();
  const byParticipation = <T>(table: Record<string, T>): Record<string, T> =>
    Object.fromEntries(
      Object.entries(table).map(([merchant, value]) => [
        fx.participations[merchant as keyof ScenarioFixture['participations']],
        value,
      ]),
    );
  return {
    ...symbolic,
    parties: {
      platformId: fx.parties.PLT,
      operatorId: fx.parties.OPE,
      organizerId: fx.parties.ORG,
    },
    commissions: byParticipation(symbolic.commissions),
    pitchFees: byParticipation(symbolic.pitchFees),
  };
}

type ScenarioWorld = ScenarioFixture & { feeRules: ScenarioFeeRuleIds };

/** La configuration du scénario, chaque règle nommant sa ligne en base (migration 0152). */
function withRuleIds(config: ResolvedConfig, fx: ScenarioWorld): ResolvedConfig {
  const ids = fx.feeRules;
  const merchants = Object.entries(fx.participations) as [keyof typeof fx.participations, string][];
  return {
    ...config,
    commissions: Object.fromEntries(
      merchants.map(([merchant, id]) => [id, { ...config.commissions[id], id: ids[merchant] }]),
    ),
    pspFees: Object.fromEntries(
      Object.entries(config.pspFees).map(([channel, rule]) => [
        channel,
        { ...rule, id: ids[channel as 'WAVE' | 'OM' | 'CARTE'] },
      ]),
    ),
    activationFee: { ...config.activationFee, id: ids.ACTIVATION },
    operatorFees: config.operatorFees.map(({ basis, rule }) => ({
      basis,
      rule: { ...rule, id: ids[basis === 'PER_MEDIA' ? 'OPERATOR_MEDIA' : 'OPERATOR_TOPUP'] },
    })),
    platformFee: { ...config.platformFee, id: ids.PLATFORM },
  };
}

/** Même configuration quelle que soit la date de l'opération (le scénario n'a qu'une version). */
export function scenarioConfigResolver(fx: () => ScenarioWorld): ConfigResolver {
  return { resolve: () => Promise.resolve(withRuleIds(scenarioResolvedConfig(fx()), fx())) };
}
