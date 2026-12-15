// Règle de production GATEWAY_V2 (passerelle locale reportée en V2, WP04 ; interfaces.md §2.4,
// ADR-304, ADR-308) :
// en production, violation TOUJOURS listée, sans connexion ; hors production, aucune.
import {
  evaluateConfigRules,
  productionRuleNames,
  registerProductionRule,
} from '../../src/processes/startup-guard';

const input = (production: boolean) => ({
  config: {
    production,
    hardwareKeystore: 'hardware',
    edgeCa: null,
    identityVerifier: null,
    devKeyFile: null,
    failpoint: null,
    allowFailpoints: null,
    tlsCertFile: '/c',
    tlsKeyFile: '/k',
    requestAuthority: 'a.test:1',
    databaseUrl: 'postgres://u:Zk9-Longue-Phrase-8hQw3@h/d',
    centralUrl: 'https://central.example.test',
    identityJwksUrl: null,
    terminalIdentityIssuer: null,
    terminalIdentityJwksUrl: null,
  } as never,
  env: {},
});

describe('règle GATEWAY_V2', () => {
  it('est enregistrée', () => {
    expect(productionRuleNames()).toContain('GATEWAY_V2');
    expect(() => registerProductionRule('GATEWAY_V2', () => null)).toThrow(/déjà/);
  });

  it('production : violation listée, même pour une configuration par ailleurs saine', () => {
    const violations = evaluateConfigRules(input(true));
    expect(violations).toContain('GATEWAY_V2: passerelle locale reportée en V2 (ADR-304)');
  });

  it('hors production : aucune violation de cette règle', () => {
    expect(evaluateConfigRules(input(false))).toEqual([]);
  });

  it('aucune variable d’environnement ne la lève', () => {
    const withEnv = {
      ...input(true),
      env: { GATEWAY_V2: '1', GATEWAY_V2_ENABLED: '1', ALLOW_GATEWAY_V2: 'true' },
    };
    expect(evaluateConfigRules(withEnv)).toContain(
      'GATEWAY_V2: passerelle locale reportée en V2 (ADR-304)',
    );
  });
});
