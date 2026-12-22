// Rôle exigé par l'API pour agir sur un versement : il dépend du type du bénéficiaire (ADR-204, SPEC §3.2,
// `PAYOUT_ROLES_BY_BENEFICIARY` de l'API). Confort d'affichage : l'API reste seule juge (403). Un lot mixte exige
// les deux rôles.
export type PayoutRole = 'ORGANIZER_ADMIN' | 'OPERATOR_ADMIN';

export const PAYOUT_ROLE_BY_KIND: Readonly<Record<string, PayoutRole>> = {
  MERCHANT: 'ORGANIZER_ADMIN',
  ORGANIZER: 'ORGANIZER_ADMIN',
  OPERATOR: 'OPERATOR_ADMIN',
  PLATFORM: 'OPERATOR_ADMIN',
  LEGAL: 'OPERATOR_ADMIN',
};

/** Rôle exigé pour un type de bénéficiaire ; `undefined` si le type est inconnu (autre nature : l'API refuse). */
export function payoutRoleFor(kind: string | undefined): PayoutRole | undefined {
  return kind === undefined ? undefined : PAYOUT_ROLE_BY_KIND[kind];
}

export type PayoutGate = { ok: true } | { ok: false; reason: 'unknown' | PayoutRole };

/**
 * Peut-on proposer l'action pour ces bénéficiaires ? Un rôle certainement manquant prime (refus sûr) ; un type
 * introuvable (droit net nul, page non chargée) donne « rôle non déterminable » : bouton désactivé, l'API juge.
 */
export function payoutGate(
  roles: ReadonlySet<string>,
  kinds: ReadonlyArray<string | undefined>,
): PayoutGate {
  if (kinds.length === 0) return { ok: false, reason: 'unknown' };
  let unknown = false;
  for (const kind of kinds) {
    const role = payoutRoleFor(kind);
    if (!role) unknown = true;
    else if (!roles.has(role)) return { ok: false, reason: role };
  }
  return unknown ? { ok: false, reason: 'unknown' } : { ok: true };
}

/** Types de bénéficiaire par identifiant de partie, d'après les droits chargés. */
export function kindsByParty(
  entitlements: ReadonlyArray<{ party_id: string; party_kind: string }>,
): Map<string, string> {
  return new Map(entitlements.map((e) => [e.party_id, e.party_kind]));
}
