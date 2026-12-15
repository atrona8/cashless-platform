// Rôles et portées proposés dans le formulaire d'attribution, d'après la description de `grantRole` du contrat
// (« Qui peut attribuer quoi »). Confort d'affichage seulement : l'API juge (`403`, `422`, `409`).
export type GrantableScope = 'OPERATOR' | 'ORGANIZER' | 'EVENT' | 'MERCHANT';

const OPERATOR_ADMIN_GRANTS: Record<string, readonly GrantableScope[]> = {
  OPERATOR_ADMIN: ['OPERATOR'],
  ORGANIZER_ADMIN: ['ORGANIZER'],
  SUPERVISOR: ['ORGANIZER', 'EVENT'],
  CASHIER: ['ORGANIZER', 'EVENT'],
  MERCHANT_ADMIN: ['MERCHANT'],
  PERSONALIZER: ['OPERATOR'],
};
const ORGANIZER_ADMIN_GRANTS: Record<string, readonly GrantableScope[]> = {
  SUPERVISOR: ['ORGANIZER', 'EVENT'],
  CASHIER: ['ORGANIZER', 'EVENT'],
  MERCHANT_ADMIN: ['MERCHANT'],
};
const PLATFORM_ADMIN_GRANTS: Record<string, readonly GrantableScope[]> = {
  OPERATOR_ADMIN: ['OPERATOR'],
};

/** Rôle attribuable -> portées admises, pour l'ensemble des rôles de la personne connectée. */
export function grantableFor(
  roles: ReadonlySet<string>,
): Record<string, readonly GrantableScope[]> {
  const out: Record<string, readonly GrantableScope[]> = {};
  const add = (grants: Record<string, readonly GrantableScope[]>): void => {
    for (const [role, scopes] of Object.entries(grants)) {
      out[role] = [...new Set([...(out[role] ?? []), ...scopes])];
    }
  };
  if (roles.has('PLATFORM_ADMIN')) add(PLATFORM_ADMIN_GRANTS);
  if (roles.has('OPERATOR_ADMIN')) add(OPERATOR_ADMIN_GRANTS);
  if (roles.has('ORGANIZER_ADMIN')) add(ORGANIZER_ADMIN_GRANTS);
  return out;
}

/**
 * Peut-on retirer cette attribution ? L'API applique au retrait la règle de l'attribution (`revokeRole` : « même droit
 * que pour attribuer ce rôle sur cette portée », `canGrant` de l'API) ; `PERSONALIZER` (portée prestataire) ne
 * s'attribue que par `OPERATOR_ADMIN`. Un rôle non attribuable (plateforme, vendeur, festivalier) ne se retire pas
 * ici : l'API répond 403. La portée exacte (événement, commerçant participant) reste jugée par l'API.
 */
export function canManageAssignment(
  roles: ReadonlySet<string>,
  role: string,
  scopeType: string,
): boolean {
  if (grantableFor(roles)[role]?.includes(scopeType as GrantableScope)) return true;
  return role === 'PERSONALIZER' && scopeType === 'OPERATOR' && roles.has('OPERATOR_ADMIN');
}

/**
 * Proposer « Désactiver » ? La désactivation coupe tout le compte : un ORGANIZER_ADMIN seul ne la voit que si chaque
 * rôle actif est un de ceux qu'il peut retirer (ADR-374). L'API juge encore (autre organisateur du même événement).
 */
export function canDisableUser(
  roles: ReadonlySet<string>,
  assignments: readonly { role: string; scope_type: string; revoked_at?: string | null }[],
): boolean {
  if (roles.has('PLATFORM_ADMIN') || roles.has('OPERATOR_ADMIN')) return true;
  return assignments
    .filter((a) => !a.revoked_at)
    .every((a) => canManageAssignment(roles, a.role, a.scope_type));
}
