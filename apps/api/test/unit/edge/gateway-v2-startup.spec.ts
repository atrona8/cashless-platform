// Garde de démarrage du processus `edge` (passerelle reportée en V2, WP04 ; interfaces.md §2.3).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  assertEdgeProcessAllowed,
  assertGatewaySwitchOpen,
  GATEWAY_V2_REFUSAL,
  GatewayV2StartupRefusedError,
} from '../../../src/edge/gateway-v2-startup';

const answering = (rows: Array<{ open: boolean }>) => jest.fn().mockResolvedValue({ rows });

describe('assertEdgeProcessAllowed', () => {
  it('production : refus, qui nomme le report en V2', () => {
    expect(() => assertEdgeProcessAllowed(true)).toThrow(GatewayV2StartupRefusedError);
    expect(() => assertEdgeProcessAllowed(true)).toThrow(/reportée en V2/);
    expect(() => assertEdgeProcessAllowed(true)).toThrow(GATEWAY_V2_REFUSAL);
  });

  it('hors production : passe, sans rien lire', () => {
    expect(() => assertEdgeProcessAllowed(false)).not.toThrow();
  });
});

describe('assertGatewaySwitchOpen', () => {
  it('interrupteur ouvert : passe, par la lecture de gateway_v2_any_enabled', async () => {
    const query = answering([{ open: true }]);
    await expect(assertGatewaySwitchOpen(query)).resolves.toBeUndefined();
    expect(query).toHaveBeenCalledWith('SELECT gateway_v2_any_enabled() AS open');
  });

  it('aucun interrupteur ouvert : refus qui nomme l’ADR-308', async () => {
    const error = await assertGatewaySwitchOpen(answering([{ open: false }])).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(GatewayV2StartupRefusedError);
    expect((error as Error).message).toContain('aucun interrupteur de test ouvert (ADR-308)');
    expect((error as Error).message).toContain('reportée en V2');
  });

  it('réponse sans ligne : refus (échec sûr)', async () => {
    await expect(assertGatewaySwitchOpen(answering([]))).rejects.toThrow(
      GatewayV2StartupRefusedError,
    );
  });

  it('valeur non booléenne : refus (jamais « vrai » par coercition)', async () => {
    await expect(
      assertGatewaySwitchOpen(answering([{ open: 'true' as unknown as boolean }])),
    ).rejects.toThrow(GatewayV2StartupRefusedError);
  });

  it('requête qui lève : refus, cause nommée', async () => {
    const query = jest.fn().mockRejectedValue(new Error('connexion refusée'));
    const error = await assertGatewaySwitchOpen(query).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GatewayV2StartupRefusedError);
    expect((error as Error).message).toContain('connexion refusée');
  });
});

// Le refus V2 réel ne se neutralise pas depuis `src/` (WP04, règle 2 de CLAUDE.md) : aucun réglage,
// aucune lecture de
// l'environnement, aucun mécanisme de test dans la garde de l'API ni dans la règle de la
// passerelle.
describe('le refus V2 n’est pas neutralisable depuis src/', () => {
  const root = join(__dirname, '..', '..', '..', '..', '..');
  const read = (path: string): string => readFileSync(join(root, path), 'utf8');
  const FORBIDDEN = /process\.env|\bjest\b|mockImplementation|NODE_ENV|\bargv\b/;

  it('le module réel refuse en production quel que soit l’environnement', () => {
    const saved = { ...process.env };
    try {
      Object.assign(process.env, {
        GATEWAY_V2: '1',
        GATEWAY_V2_ENABLED: '1',
        ALLOW_GATEWAY_V2: 'true',
        EDGE_ALLOW_GATEWAY_V2: '1',
        NODE_ENV: 'test',
      });
      expect(() => assertEdgeProcessAllowed(true)).toThrow(GatewayV2StartupRefusedError);
    } finally {
      for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
      Object.assign(process.env, saved);
    }
  });

  it('gateway-v2-startup.ts ne lit ni environnement, ni argument, ni mécanisme de test', () => {
    expect(read('apps/api/src/edge/gateway-v2-startup.ts').replace(/\/\/.*$/gm, '')).not.toMatch(
      FORBIDDEN,
    );
  });

  it('l’appel de serve est inconditionnel pour edge et ne dépend que de config.production', () => {
    const bootstrap = read('apps/api/src/processes/bootstrap.ts');
    expect(bootstrap).toMatch(
      /if \(options\.listener === 'edge'\) assertEdgeProcessAllowed\(transport\.production\);/,
    );
  });

  it('la règle GATEWAY_V2 de la passerelle ne lit ni environnement ni configuration', () => {
    const guard = read('apps/gateway/src/processes/startup-guard.ts');
    const rule = /registerProductionRule\(\s*'GATEWAY_V2',([\s\S]*?)\);/.exec(guard);
    expect(rule).not.toBeNull();
    expect(rule![1]!.replace(/\/\/.*$/gm, '')).toMatch(/^\s*\(\) => '[^']*',?\s*$/);
  });
});
