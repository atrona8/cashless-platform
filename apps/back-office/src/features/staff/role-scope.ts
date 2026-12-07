// Rôles et portées proposés dans le formulaire d'attribution, d'après la description de `grantRole` du contrat
// (« Qui peut attribuer quoi »). Confort d'affichage seulement : l'API juge (`403`, `422`, `409`).
export type GrantableScope = 'OPERATOR' | 'ORGANIZER' | 'EVENT' | 'MERCHANT';

const OPERATOR_ADMIN_GRANTS: Record<string, readonly GrantableScope[]> = {
  OPERATOR_ADMIN: ['OPERATOR'],
  ORGANIZER_ADMIN: ['ORGANIZER'],
  SUPERVISOR: ['ORGANIZER', 'EVENT'],
  CASHIER: ['ORGANIZER', 'EVENT'],
  MERCHANT_ADMIN: ['MERCHANT'],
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
