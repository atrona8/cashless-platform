import type { StaffProfile } from '@/lib/api/types';

export type StaffAssignment = StaffProfile['assignments'][number];

export type Profile = 'PLT' | 'OPE' | 'ORG' | 'SUP' | 'MCH' | 'STAFF';

export interface Space {
  /** Clé stable de l'espace : `<profil>:<périmètre>`. C'est la seule valeur gardée dans `sessionStorage`. */
  key: string;
  profile: Profile;
  role: string;
  scopeType: string;
  scopeId: string | null;
}

/** Clé de `sessionStorage` : ne reçoit que la clé d'un espace, ni jeton ni donnée personnelle. */
export const SPACE_STORAGE_KEY = 'bo.space';

const PROFILE_ORDER: readonly Profile[] = ['PLT', 'OPE', 'ORG', 'SUP', 'MCH', 'STAFF'];

const ROLE_PROFILE: Readonly<Record<string, Profile>> = {
  PLATFORM_ADMIN: 'PLT',
  OPERATOR_ADMIN: 'OPE',
  ORGANIZER_ADMIN: 'ORG',
  SUPERVISOR: 'SUP',
  MERCHANT_ADMIN: 'MCH',
  CASHIER: 'STAFF',
  PERSONALIZER: 'STAFF',
};

/** Profil d'un rôle ; `undefined` pour un rôle qui n'a pas de coque (aucun). */
export function profileOf(role: string): Profile | undefined {
  return ROLE_PROFILE[role];
}

/**
 * Un espace par couple (profil, périmètre), dédoublonné ; ordre PLT, OPE, ORG, SUP, MCH, STAFF.
 * Affichage seulement : `can(op)` reste calculé sur tous les rôles (C-005).
 */
export function spacesOf(assignments: readonly StaffAssignment[]): Space[] {
  const seen = new Map<string, Space>();
  for (const a of assignments) {
    const profile = profileOf(a.role);
    if (!profile) continue;
    const scopeId = a.scope_id ?? null;
    const key = `${profile}:${scopeId ?? ''}`;
    if (!seen.has(key)) {
      seen.set(key, { key, profile, role: a.role, scopeType: a.scope_type, scopeId });
    }
  }
  return [...seen.values()].sort(
    (x, y) => PROFILE_ORDER.indexOf(x.profile) - PROFILE_ORDER.indexOf(y.profile),
  );
}

/** Espace choisi ; une clé absente ou inconnue donne le premier espace, aucun espace donne `undefined`. */
export function pickSpace(spaces: readonly Space[], storedKey: string | null): Space | undefined {
  return spaces.find((s) => s.key === storedKey) ?? spaces[0];
}
