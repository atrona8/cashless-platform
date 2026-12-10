// WP14 (reste m5 de la revue 14k) : les règles de rôle recopiées par le back-office suivent celles de l'API.
// Les quinze lignes `API` de `approvals/action-roles.ts` et `payouts/payout-roles.ts` sont comparées au code de
// l'API (définitions d'actions : `requiredRole`) et au contrat (`x-roles` des décisions). Toute dérive échoue.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { APPROVAL_ACTION_ROLES } from '@/features/approvals/action-roles';
import { PAYOUT_ROLE_BY_KIND } from '@/features/payouts/payout-roles';

const API_SRC = resolve(__dirname, '../../../../api/src');
const OPENAPI = resolve(__dirname, '../../../../../packages/contracts/openapi.yaml');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
  });
}

const FILES = sourceFiles(API_SRC).map((path) => ({ path, text: readFileSync(path, 'utf8') }));

/** Valeur d'une constante de l'API (`export const NAME[: type] = ...;`) : codes de rôle cités. */
function constantRoles(name: string): string[] {
  for (const { text } of FILES) {
    const m = new RegExp(`const ${name}\\b[^=]*=\\s*([^;]+);`).exec(text);
    if (m) return [...m[1]!.matchAll(/'([A-Z_]+)'/g)].map((r) => r[1]!);
  }
  throw new Error(`Constante de rôle introuvable dans l'API : ${name}`);
}

function rolesOfExpression(expr: string): string[] {
  const literals = [...expr.matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]!);
  if (literals.length > 0) return literals;
  const name = /^[A-Z_]+/.exec(expr.trim())?.[0];
  if (!name) throw new Error(`Expression de rôle illisible : ${expr}`);
  return constantRoles(name);
}

/** Action -> rôles, d'après les définitions enregistrées de l'API. */
function apiRegistry(): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const { path, text } of FILES) {
    // Fabrique des réglages d'événement : `settingsChange('ACTION', 'ROLE')`.
    for (const m of text.matchAll(/this\.settingsChange\(\s*'([A-Z_]+)',\s*'([A-Z_]+)'/g))
      found.set(m[1]!, [m[2]!]);
    const lines = text.split('\n');
    lines.forEach((line, i) => {
      const role = /^\s*requiredRole:\s*(.+?),?\s*$/.exec(line);
      if (!role || path.endsWith('action-registry.ts')) return;
      // Action de la définition : la ligne `action:` la plus proche au-dessus (littéral ou union de littéraux).
      let action: string[] | undefined;
      for (let j = i - 1; j >= Math.max(0, i - 6) && !action; j--) {
        const a = /^\s*action(?:\??):\s*((?:'[A-Z_]+'(?:\s*\|\s*)?)+)/.exec(lines[j]!);
        if (a) action = [...a[1]!.matchAll(/'([A-Z_]+)'/g)].map((x) => x[1]!);
      }
      if (!action) {
        // Rôle passé en paramètre (fabrique) : déjà couvert par `settingsChange`.
        if (/^[a-z]/.test(role[1]!)) return;
        throw new Error(`Action introuvable au-dessus de requiredRole dans ${path}:${i + 1}`);
      }
      for (const a of action) found.set(a, rolesOfExpression(role[1]!));
    });
  }
  return found;
}

describe('dérive des règles de rôle recopiées (API -> back-office)', () => {
  const registry = apiRegistry();

  it('lit les définitions de l’API (au moins vingt actions)', () => {
    expect(registry.size).toBeGreaterThanOrEqual(20);
  });

  it('chaque action enregistrée par l’API a la même ligne de rôles dans la table (SPEC ou API)', () => {
    for (const [action, roles] of registry) {
      const rule = APPROVAL_ACTION_ROLES[action];
      expect({ action, present: rule !== undefined }).toEqual({ action, present: true });
      expect({ action, roles: [...rule!.roles].sort() }).toEqual({
        action,
        roles: [...new Set(roles)].sort(),
      });
    }
  });

  it('chaque ligne de la table correspond à une action enregistrée par l’API (retrait ou renommage : échec)', () => {
    for (const action of Object.keys(APPROVAL_ACTION_ROLES))
      expect({ action, registered: registry.has(action) }).toEqual({ action, registered: true });
  });

  it('les rôles de la table sont admis par `x-roles` des décisions du contrat', () => {
    const yaml = readFileSync(OPENAPI, 'utf8');
    const xroles = (op: string): string[] => {
      const at = yaml.indexOf(`operationId: ${op}\n`);
      expect(at).toBeGreaterThan(0);
      const m = /x-roles:\s*\[([^\]]*)\]/.exec(yaml.slice(at, at + 400));
      expect(m).not.toBeNull();
      return m![1]!.split(',').map((r) => r.trim());
    };
    for (const op of ['approveApprovalRequest', 'rejectApprovalRequest']) {
      const allowed = new Set(xroles(op));
      for (const [action, rule] of Object.entries(APPROVAL_ACTION_ROLES))
        for (const role of rule.roles)
          expect({ op, action, role, allowed: allowed.has(role) }).toEqual({
            op,
            action,
            role,
            allowed: true,
          });
    }
  });

  it('les rôles de versement par nature de bénéficiaire sont ceux de l’API', () => {
    const text = readFileSync(join(API_SRC, 'payouts/payout-action.ts'), 'utf8');
    const block = /PAYOUT_ROLES_BY_BENEFICIARY[^=]*=\s*Object\.freeze\(\{([^}]*)\}/.exec(text);
    expect(block).not.toBeNull();
    const api = Object.fromEntries(
      [...block![1]!.matchAll(/([A-Z]+):\s*'([A-Z_]+)'/g)].map((m) => [m[1]!, m[2]!]),
    );
    expect(Object.keys(api).length).toBeGreaterThanOrEqual(4);
    expect(PAYOUT_ROLE_BY_KIND).toEqual(api);
  });
});
