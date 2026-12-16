// Royaume `cashless-terminal` (mission E, WP06, research R-12 et R-13) : lu dans le fichier d'import.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const KEYCLOAK = join(__dirname, '../../../../../tools/keycloak');
const realm = JSON.parse(readFileSync(join(KEYCLOAK, 'realm-cashless-terminal.json'), 'utf8')) as {
  realm: string;
  registrationAllowed: boolean;
  passwordPolicy: string;
  bruteForceProtected: boolean;
  permanentLockout: boolean;
  failureFactor: number;
  waitIncrementSeconds: number;
  maxFailureWaitSeconds: number;
  maxDeltaTimeSeconds: number;
  clients: Array<{
    clientId: string;
    publicClient: boolean;
    secret?: string;
    standardFlowEnabled: boolean;
    implicitFlowEnabled: boolean;
    directAccessGrantsEnabled: boolean;
    serviceAccountsEnabled: boolean;
    defaultClientScopes?: string[];
    attributes: Record<string, string>;
    protocolMappers: Array<{ protocolMapper: string; config: Record<string, string> }>;
  }>;
  groups: Array<{ name: string }>;
  users: Array<{
    serviceAccountClientId?: string;
    realmRoles?: string[];
    clientRoles?: Record<string, string[]>;
  }>;
};
const client = (id: string) => realm.clients.find((c) => c.clientId === id)!;

describe('royaume cashless-terminal (R-12, R-13)', () => {
  it('politique du PIN : six chiffres exactement, différent de l’identifiant', () => {
    expect(realm.realm).toBe('cashless-terminal');
    for (const part of [
      'length(6)',
      'maxLength(6)',
      'digits(6)',
      'regexPattern(^[0-9]{6}$)',
      'notUsername',
    ])
      expect(realm.passwordPolicy).toContain(part);
  });

  it('force brute en seconde couche : 10 échecs, blocage de 15 min, jamais définitif', () => {
    expect(realm.bruteForceProtected).toBe(true);
    expect(realm.permanentLockout).toBe(false);
    // Jamais sous le seuil de la base (5, bloqué avant Keycloak, R-02).
    expect(realm.failureFactor).toBeGreaterThanOrEqual(10);
    expect(realm.waitIncrementSeconds).toBe(900);
    expect(realm.maxFailureWaitSeconds).toBe(900);
    expect(realm.maxDeltaTimeSeconds).toBe(43200);
  });

  it('inscription fermée, groupe staff', () => {
    expect(realm.registrationAllowed).toBe(false);
    expect(realm.groups.map((g) => g.name)).toContain('staff');
  });

  it('trois clients confidentiels, aucun flux navigateur ni implicite', () => {
    expect(realm.clients.map((c) => c.clientId).sort()).toEqual([
      'cashless-terminal-admin',
      'cashless-terminal-approval',
      'cashless-terminal-session',
    ]);
    for (const c of realm.clients) {
      expect(c.publicClient).toBe(false);
      expect(c.standardFlowEnabled).toBe(false);
      expect(c.implicitFlowEnabled).toBe(false);
    }
  });

  it('direct grant sur la session et l’approbation seulement ; compte de service sur l’admin seul', () => {
    expect(client('cashless-terminal-session').directAccessGrantsEnabled).toBe(true);
    expect(client('cashless-terminal-approval').directAccessGrantsEnabled).toBe(true);
    expect(client('cashless-terminal-admin').directAccessGrantsEnabled).toBe(false);
    expect(client('cashless-terminal-admin').serviceAccountsEnabled).toBe(true);
    expect(client('cashless-terminal-session').serviceAccountsEnabled).toBe(false);
    expect(client('cashless-terminal-approval').serviceAccountsEnabled).toBe(false);
    // Keycloak 26.8 : l'API d'administration exige l'étendue `kc-admin-api` dans le jeton du compte de service.
    expect(client('cashless-terminal-admin').defaultClientScopes).toContain('kc-admin-api');
  });

  it('compte de service : le seul droit de gestion est manage-users, la recherche par identifiant n’en demande pas plus (ADR-378)', () => {
    const account = realm.users.find((u) => u.serviceAccountClientId === 'cashless-terminal-admin');
    expect(account?.clientRoles).toEqual({ 'realm-management': ['manage-users'] });
    expect(account?.realmRoles).toEqual(['default-roles-cashless-terminal']);
  });

  it('jeton de session de 12 h (cashless-api), jeton d’approbation de 5 min (cashless-approval)', () => {
    const audience = (id: string) =>
      client(id).protocolMappers.find((m) => m.protocolMapper === 'oidc-audience-mapper')?.config[
        'included.custom.audience'
      ];
    expect(client('cashless-terminal-session').attributes['access.token.lifespan']).toBe('43200');
    expect(audience('cashless-terminal-session')).toBe('cashless-api');
    expect(client('cashless-terminal-approval').attributes['access.token.lifespan']).toBe('300');
    expect(audience('cashless-terminal-approval')).toBe('cashless-approval');
  });

  it('aucun secret en clair : tout est substitué à l’import (${…})', () => {
    for (const c of realm.clients) expect(c.secret).toMatch(/^\$\{CASHLESS_TERMINAL_[A-Z_]+\}$/);
    expect(readFileSync(join(KEYCLOAK, 'realm-cashless-terminal.json'), 'utf8')).not.toMatch(
      /"(secret|value|password)"\s*:\s*"(?!\$\{)/,
    );
  });

  it('aucun e-mail ni nom obligatoires pour le compte miroir (profil utilisateur)', () => {
    const text = readFileSync(join(KEYCLOAK, 'realm-cashless-terminal.json'), 'utf8');
    expect(text).toContain('declarative-user-profile');
    expect(text).not.toContain('\\"required\\"');
  });

  it('docker-compose et .env.example portent les trois secrets et le second volume', () => {
    const compose = readFileSync(join(KEYCLOAK, 'docker-compose.yml'), 'utf8');
    const env = readFileSync(join(KEYCLOAK, '.env.example'), 'utf8');
    expect(compose).toContain('realm-cashless-terminal.json:/opt/keycloak/data/import/');
    for (const name of ['SESSION', 'APPROVAL', 'ADMIN']) {
      expect(compose).toContain(`CASHLESS_TERMINAL_${name}_CLIENT_SECRET`);
      expect(env).toMatch(new RegExp(`^CASHLESS_TERMINAL_${name}_CLIENT_SECRET=`, 'm'));
    }
  });
});
