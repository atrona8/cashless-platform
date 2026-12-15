// Qui gère qui (SPEC 2.0 §3.2, interfaces.md §2, mission personnel-droits, décisions du 13/12/2026) :
//   PLATFORM_ADMIN  → OPERATOR_ADMIN ;
//   OPERATOR_ADMIN  → OPERATOR_ADMIN, ORGANIZER_ADMIN, PERSONALIZER (plus SUPERVISOR, CASHIER, MERCHANT_ADMIN) ;
//   ORGANIZER_ADMIN → SUPERVISOR et CASHIER (portée EVENT seule), MERCHANT_ADMIN des commerçants de sa descendance
//                     (party.parent_id) ;
//   MERCHANT_ADMIN  → MERCHANT_ADMIN de son commerçant.
// Plus bas sans flèche directe : lecture seule. Jamais à soi-même ; VENDOR et CUSTOMER ne sont pas attribuables ici.
// Le retrait suit la même règle. C'est la SEULE copie de la règle (E5) : le back-office lit `managed` et
// `can_disable`, il ne la recopie pas. Écart accepté : portée EVENT seule faite par l'API (ADR-358, OP-N331).
// À FAIRE RELIRE PAR UNE PERSONNE (droits).
import { ProblemException } from '../../errors/problem';
import type { Principal, Role, ScopeType } from '../principal';
import { exercisedRole, type ScopeLink, type ScopeRef } from '../scope-resolver';

/** Rôles attribuables par `grantRole`. */
export const GRANTABLE_ROLES = [
  'OPERATOR_ADMIN',
  'ORGANIZER_ADMIN',
  'SUPERVISOR',
  'CASHIER',
  'MERCHANT_ADMIN',
  'PERSONALIZER',
] as const;
export type GrantableRole = (typeof GRANTABLE_ROLES)[number];

/** Portées compatibles avec chaque rôle attribuable. SUPERVISOR et CASHIER : EVENT seule (ADR-358). */
export const ROLE_SCOPES: Readonly<Record<GrantableRole, readonly ScopeType[]>> = {
  OPERATOR_ADMIN: ['OPERATOR'],
  ORGANIZER_ADMIN: ['ORGANIZER'],
  SUPERVISOR: ['EVENT'],
  CASHIER: ['EVENT'],
  MERCHANT_ADMIN: ['MERCHANT'],
  PERSONALIZER: ['OPERATOR'],
};

/** Ce que chaque rôle d'administration gère (colonnes « G » de interfaces.md §2). */
export const GRANTERS: ReadonlyArray<{
  granter: Role;
  roles: readonly GrantableRole[];
}> = [
  { granter: 'PLATFORM_ADMIN', roles: ['OPERATOR_ADMIN'] },
  { granter: 'OPERATOR_ADMIN', roles: ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'PERSONALIZER'] },
  { granter: 'ORGANIZER_ADMIN', roles: ['SUPERVISOR', 'CASHIER', 'MERCHANT_ADMIN'] },
  { granter: 'MERCHANT_ADMIN', roles: ['MERCHANT_ADMIN'] },
];

/** Rôle et portée demandés, validés : `422 VALIDATION_FAILED` si non attribuable ou incompatible. */
/** Portée d'une attribution donnée par l'API : toujours un objet (jamais PLATFORM). */
export type GrantScope = Extract<ScopeRef, { id: string }>;

export function grantTarget(
  role: string,
  scopeType: string,
  scopeId: string | null | undefined,
): GrantScope & { role: GrantableRole } {
  if (!(GRANTABLE_ROLES as readonly string[]).includes(role)) {
    throw new ProblemException('VALIDATION_FAILED', {
      status: 422,
      detail: `Rôle non attribuable ici : ${role}.`,
    });
  }
  const grantable = role as GrantableRole;
  if (!(ROLE_SCOPES[grantable] as readonly string[]).includes(scopeType) || !scopeId) {
    throw new ProblemException('VALIDATION_FAILED', {
      status: 422,
      detail: `Portée ${scopeType} incompatible avec le rôle ${role} (attendu : ${ROLE_SCOPES[grantable].join(' ou ')}, avec un objet).`,
    });
  }
  return { role: grantable, type: scopeType as GrantScope['type'], id: scopeId };
}

/**
 * Rôle de l'administrateur qui gère (attribue, retire) `role` sur la portée dont `chain` est la chaîne ;
 * `undefined` si aucun. `chain` est celle de l'objet de la portée (voir `assignmentChain`) : pour un commerçant,
 * son organisateur parent (`party.parent_id`), jamais ses participations.
 */
export function canManage(
  caller: Principal,
  role: GrantableRole,
  chain: readonly ScopeLink[],
): Role | undefined {
  for (const rule of GRANTERS) {
    if (!rule.roles.includes(role)) continue;
    const held = exercisedRole(caller, [rule.granter], chain);
    if (held) return held;
  }
  return undefined;
}

/** Ligne de rôle avec ce qu'il faut pour bâtir sa chaîne sans autre requête. */
export interface ScopedRole {
  role: string;
  scopeType: string;
  scopeId: string | null;
  /** Organisateur de l'événement (portée EVENT). */
  eventOrganizerId?: string | null;
  /** Organisateur parent du commerçant (portée MERCHANT). */
  merchantParentId?: string | null;
}

/** Portée visée puis ses englobantes, d'après les colonnes déjà lues (aucune requête). */
export function assignmentChain(row: ScopedRole, operatorId: string): ScopeLink[] {
  const operator: ScopeLink = { scope: { type: 'OPERATOR', id: operatorId } };
  const platform: ScopeLink = { scope: { type: 'PLATFORM' } };
  const organizer = (id: string | null | undefined): ScopeLink[] =>
    id ? [{ scope: { type: 'ORGANIZER', id } }] : [];
  switch (row.scopeType) {
    case 'EVENT':
      return [
        { scope: { type: 'EVENT', id: row.scopeId! } },
        ...organizer(row.eventOrganizerId),
        operator,
        platform,
      ];
    case 'MERCHANT':
      return [
        { scope: { type: 'MERCHANT', id: row.scopeId! } },
        ...organizer(row.merchantParentId),
        operator,
        platform,
      ];
    case 'ORGANIZER':
      return [{ scope: { type: 'ORGANIZER', id: row.scopeId! } }, operator, platform];
    case 'OPERATOR':
      return [{ scope: { type: 'OPERATOR', id: row.scopeId! } }, platform];
    default:
      return [platform];
  }
}

/** Rôle de l'appelant qui gère ce rôle déjà attribué (jamais le sien : personne ne se gère soi-même). */
export function managingRole(
  caller: Principal,
  targetUserId: string,
  row: ScopedRole,
  operatorId: string,
): Role | undefined {
  if (caller.userId === targetUserId) return undefined;
  if (!(GRANTABLE_ROLES as readonly string[]).includes(row.role)) return undefined;
  const role = row.role as GrantableRole;
  if (!(ROLE_SCOPES[role] as readonly string[]).includes(row.scopeType)) return undefined;
  return canManage(caller, role, assignmentChain(row, operatorId));
}

/** L'appelant gère ce rôle déjà attribué. */
export const manages = (
  caller: Principal,
  targetUserId: string,
  row: ScopedRole,
  operatorId: string,
): boolean => managingRole(caller, targetUserId, row, operatorId) !== undefined;

/**
 * Désactiver (ou réactiver) un compte : l'`OPERATOR_ADMIN` de son prestataire, sauf lui-même et une personne de la
 * plateforme ; sinon seulement qui gère TOUS ses rôles (au moins un). Fonction unique de la liste (`can_disable`),
 * de la fiche et de la route (WP05). Le dernier `OPERATOR_ADMIN` actif est gardé par la base (`CL086`).
 */
export function canDisable(
  caller: Principal,
  person: { userId: string; roles: ReadonlyArray<{ role: string; managed: boolean }> },
): boolean {
  if (caller.userId === person.userId) return false;
  if (person.roles.some((r) => r.role === 'PLATFORM_ADMIN')) return false;
  if (caller.assignments.some((a) => a.role === 'OPERATOR_ADMIN' && a.scopeType === 'OPERATOR'))
    return true;
  return person.roles.length > 0 && person.roles.every((r) => r.managed);
}

/** Rôles qui administrent les personnes d'un prestataire, du plus large au plus restreint. */
const STAFF_ADMINS: readonly Role[] = ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN'];

/**
 * Rôle d'administration exercé sur les personnes du prestataire de la transaction (le plus large tenu parmi
 * `allowed`), sinon `403`. Le prestataire a déjà été contrôlé par le contexte (`IdentityTenantContext`).
 */
export function staffAdminRole(
  principal: Principal,
  allowed: readonly Role[] = STAFF_ADMINS,
): Role {
  const role = STAFF_ADMINS.find(
    (r) => allowed.includes(r) && principal.assignments.some((a) => a.role === r),
  );
  if (!role) throw new ProblemException('FORBIDDEN');
  return role;
}

/** Organisateurs administrés par la personne (restriction de visibilité d'un ORGANIZER_ADMIN). */
export function administeredOrganizers(principal: Principal): string[] {
  return principal.assignments
    .filter((a) => a.role === 'ORGANIZER_ADMIN' && a.scopeType === 'ORGANIZER' && a.scopeId)
    .map((a) => a.scopeId!);
}
