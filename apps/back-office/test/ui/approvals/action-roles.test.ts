// WP20 : la table « action -> rôles » du back-office suit le tableau de `docs/SPECIFICATION.md` §3.4. Toute dérive
// (action ajoutée ou retirée à la SPEC, rôle changé d'un côté seulement) fait échouer ce test.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  APPROVAL_ACTION_ROLES,
  holdsActionRole,
  rolesForAction,
} from '@/features/approvals/action-roles';
import { canDecide } from '@/features/approvals/can-decide';

const SPEC = resolve(__dirname, '../../../../../docs/SPECIFICATION.md');
const ROLES = [
  'PLATFORM_ADMIN',
  'OPERATOR_ADMIN',
  'ORGANIZER_ADMIN',
  'SUPERVISOR',
  'MERCHANT_ADMIN',
];

/** Lignes du tableau « Action | Opération | Rôle exigé » de §3.4 : actions (codes en majuscules) et rôles cités. */
function specRows(): Array<{ actions: string[]; roles: string[]; line: string }> {
  const text = readFileSync(SPEC, 'utf8');
  const start = text.indexOf('| Action | Opération | Rôle exigé');
  expect(start).toBeGreaterThan(0);
  const rows: Array<{ actions: string[]; roles: string[]; line: string }> = [];
  for (const line of text.slice(start).split('\n').slice(2)) {
    if (!line.startsWith('|')) break;
    const cells = line.split('|').map((c) => c.trim());
    const actions = [...(cells[1] ?? '').matchAll(/`([A-Z_]+)`/g)].map((m) => m[1]!);
    const roles = [...(cells[3] ?? '').matchAll(/`([A-Z_]+)`/g)]
      .map((m) => m[1]!)
      .filter((r) => ROLES.includes(r));
    rows.push({ actions, roles: [...new Set(roles)], line });
  }
  return rows;
}

describe('table des rôles par action d’approbation', () => {
  const rows = specRows();

  it('lit le tableau de la SPEC (neuf lignes au moins)', () => {
    expect(rows.length).toBeGreaterThanOrEqual(9);
  });

  it('chaque action dont la SPEC cite le rôle a la même ligne `SPEC` dans la table, sans écart', () => {
    for (const row of rows.filter((r) => r.roles.length > 0)) {
      for (const action of row.actions) {
        const rule = APPROVAL_ACTION_ROLES[action];
        expect({ action, present: rule !== undefined }).toEqual({ action, present: true });
        expect({ action, roles: [...rule!.roles].sort() }).toEqual({
          action,
          roles: [...row.roles].sort(),
        });
        expect({ action, source: rule!.source }).toEqual({ action, source: 'SPEC' });
      }
    }
  });

  it('une ligne `SPEC` de la table existe dans le tableau de la SPEC (action retirée ou renommée : échec)', () => {
    const inSpec = new Set(rows.flatMap((r) => (r.roles.length > 0 ? r.actions : [])));
    for (const [action, rule] of Object.entries(APPROVAL_ACTION_ROLES)) {
      if (rule.source === 'SPEC')
        expect({ action, inSpec: inSpec.has(action) }).toEqual({ action, inSpec: true });
    }
  });

  it('une action que la SPEC chiffre n’est pas déclarée `API` (elle doit suivre la SPEC)', () => {
    const inSpec = new Set(rows.flatMap((r) => (r.roles.length > 0 ? r.actions : [])));
    for (const [action, rule] of Object.entries(APPROVAL_ACTION_ROLES)) {
      if (inSpec.has(action))
        expect({ action, source: rule.source }).toEqual({ action, source: 'SPEC' });
    }
  });

  it('chaque rôle de la table est un rôle humain connu', () => {
    for (const rule of Object.values(APPROVAL_ACTION_ROLES)) {
      for (const role of rule.roles) expect(ROLES).toContain(role);
    }
  });

  it('holdsActionRole : rôle exigé tenu ou non ; action inconnue : pas de filtrage', () => {
    expect(holdsActionRole(new Set(['SUPERVISOR']), 'WAIVE_SEQ_GAP')).toBe(true);
    expect(holdsActionRole(new Set(['ORGANIZER_ADMIN']), 'WAIVE_SEQ_GAP')).toBe(false);
    expect(holdsActionRole(new Set(['SUPERVISOR']), 'FORCE_CENTRAL_AUTHORITY')).toBe(false);
    expect(holdsActionRole(new Set(['OPERATOR_ADMIN']), 'KYC_REVOCATION')).toBe(true);
    expect(holdsActionRole(new Set(['CASHIER']), 'APP_PSP_SELECTION')).toBe(true);
    expect(rolesForAction('APP_PSP_SELECTION')).toBeUndefined();
    // SPEC §3.4, ADR-433 : les écritures manuelles sont à l'administrateur du prestataire seul.
    expect(rolesForAction('ADJUSTMENT')).toEqual(['OPERATOR_ADMIN']);
    expect(rolesForAction('ANOMALY_RESOLUTION')).toEqual(['OPERATOR_ADMIN']);
  });

  it('canDecide : le rôle exigé par l’action compte, en plus des droits de l’opération', () => {
    const request = {
      status: 'PENDING' as const,
      expires_at: new Date(Date.now() + 3_600_000).toISOString(),
      requested_by: 'someone-else',
      action: 'WAIVE_SEQ_GAP',
    };
    const can = () => true;
    const now = Date.now();
    expect(canDecide(request, 'me', can, now, new Set(['SUPERVISOR']))).toBe(true);
    expect(canDecide(request, 'me', can, now, new Set(['ORGANIZER_ADMIN']))).toBe(false);
  });
});
