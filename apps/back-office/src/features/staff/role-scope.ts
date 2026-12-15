// Rôles et portées PROPOSÉS dans le formulaire d'attribution : table d'AFFICHAGE minimale, miroir lisible de la table
// « qui gère qui » (interfaces.md §2). Ce n'est pas la règle : elle vit seulement dans l'API (`role-rules.ts`, E5),
// qui juge (`403`, `409`, `422`). Le back-office ne décide d'aucun droit de retrait ou de gestion : il lit `managed`,
// `can_disable` et `role_assignments[].managed` de la réponse.
export type GrantableScope = 'OPERATOR' | 'ORGANIZER' | 'EVENT' | 'MERCHANT';

type Offer = Record<string, readonly GrantableScope[]>;

// Niveau direct seulement ; `SUPERVISOR` et `CASHIER` en portée `EVENT` seule (jamais `ORGANIZER`).
const OFFER_BY_ROLE: Record<string, Offer> = {
  PLATFORM_ADMIN: { OPERATOR_ADMIN: ['OPERATOR'] },
  OPERATOR_ADMIN: {
    OPERATOR_ADMIN: ['OPERATOR'],
    ORGANIZER_ADMIN: ['ORGANIZER'],
    PERSONALIZER: ['OPERATOR'],
  },
  ORGANIZER_ADMIN: {
    SUPERVISOR: ['EVENT'],
    CASHIER: ['EVENT'],
    MERCHANT_ADMIN: ['MERCHANT'],
  },
  MERCHANT_ADMIN: { MERCHANT_ADMIN: ['MERCHANT'] },
};

/** Rôle proposé -> portées proposées, pour l'ensemble des rôles de la personne connectée (affichage seulement). */
export function grantableFor(
  roles: ReadonlySet<string>,
): Record<string, readonly GrantableScope[]> {
  const out: Record<string, readonly GrantableScope[]> = {};
  for (const admin of Object.keys(OFFER_BY_ROLE)) {
    if (!roles.has(admin)) continue;
    for (const [role, scopes] of Object.entries(OFFER_BY_ROLE[admin]!)) {
      out[role] = [...new Set([...(out[role] ?? []), ...scopes])];
    }
  }
  return out;
}
